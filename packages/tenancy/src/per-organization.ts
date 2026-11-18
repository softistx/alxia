import {
	ConflictError,
	isObjectIdString,
	type Mongo,
	type MongoActor,
	type MongoConfig,
} from '@softistx/mongo';
import { migrate } from '@softistx/mongo/migrations';
import { activateTenant } from './activate';
import { createTenantDatabases, type TenantDatabases } from './databases';
import { visitTenants } from './each-tenant';
import { organizationRequired, slugTaken, unknownOrganization } from './errors';
import { dbOf, migrateEachTenant, migrateTargets } from './migrate';
import { bindModules } from './modules';
import type { DatabaseNaming } from './names';
import type {
	EachTenant,
	EachTenantOptions,
	Membership,
	MigrationLists,
	Resolution,
	Tenant,
	TenantRegistry,
	TenantResult,
	TenantStore,
	Viewer,
} from './types';

export const DEFAULT_HEADER = 'x-organization-id';

interface OrganizationBase<K, T extends Tenant, M> extends MigrationLists {
	/** The host's core database: the tenant registry, accounts, cross-tenant data. */
	core: Mongo<K>;
	registry: TenantRegistry<T>;
	/** The request header naming the tenant, by id or slug. Default `x-organization-id`. */
	header?: string;
	/** Whether the viewer belongs to the tenant, and as what. */
	membership: Membership<M>;
	/** Extra work on the core database during `sync()` (an auth library's collections, say). */
	syncCore?: (core: Mongo<K>) => Promise<void>;
}

/** The store makes its own cache of tenant databases, and closes it. */
export interface OwnedDatabases<C> {
	/** The prefix of a tenant database (`<prefix><id>`), or a function from the tenant id. */
	database: DatabaseNaming;
	/** Open tenant databases kept in the cache. Default 10. */
	size?: number;
	/** The wiring of one tenant database, on the shared client. */
	configure: (database: string) => MongoConfig<C>;
	databases?: undefined;
}

/**
 * The store reuses a cache the host made with `createTenantDatabases`, so its
 * HTTP app, workers and tests share one set of connections. The naming, size
 * and wiring are the cache's own: `database`, `size` and `configure` are not
 * accepted next to it. The cache belongs to the host: `store.close()` leaves
 * it open, and the host closes it.
 */
export interface SharedDatabases<C> {
	databases: TenantDatabases<C>;
	database?: undefined;
	size?: undefined;
	configure?: undefined;
}

export type PerOrganizationOptions<
	C,
	K,
	T extends Tenant,
	M,
> = OrganizationBase<K, T, M> & (OwnedDatabases<C> | SharedDatabases<C>);

/** A `perOrganization` store, and the pieces it is made of. */
export interface PerOrganizationStore<C, K, T extends Tenant, M>
	extends TenantStore<C, K, T, M> {
	readonly kind: 'perOrganization';
	readonly header: string;
	readonly databases: TenantDatabases<C>;
	/** Marks a `provisioning` tenant `active`; see `activateTenant`. */
	activate(tenantId: string, actor: string): Promise<T>;
}

// The store's own cache.
function ownDatabases<C>(options: OwnedDatabases<C>): TenantDatabases<C> {
	const { database, configure, size } = options;
	if (database === undefined || configure === undefined) {
		throw new TypeError(
			'perOrganization needs either `databases`, or `database` and `configure`',
		);
	}
	return createTenantDatabases<C>({
		database,
		configure,
		...(size === undefined ? {} : { size }),
	});
}

// `fn` for every active tenant, or every one with `withDeleted`.
async function eachOf<C, T extends Tenant, R>(
	registry: TenantRegistry<T>,
	databases: TenantDatabases<C>,
	fn: (tenant: T, mongo: Mongo<C>) => Promise<R>,
	options: EachTenantOptions = {},
): Promise<R[] | TenantResult<T, R>[]> {
	const withDeleted = options.withDeleted ?? false;
	const all = await registry.list({ withDeleted });
	const visited = withDeleted
		? all
		: all.filter((tenant) => tenant.status === 'active');
	return visitTenants(visited, (t) => databases.open(t.id), fn, options);
}

// `db:sync`: the core, then every organisation's database; their names.
async function syncAll<C, K, T extends Tenant, M>(
	options: PerOrganizationOptions<C, K, T, M>,
	databases: TenantDatabases<C>,
): Promise<string[]> {
	const { core, registry } = options;
	await core.sync();
	await options.syncCore?.(core);
	const names = [dbOf(core).databaseName];
	for (const tenant of await registry.list({ withDeleted: true })) {
		await (await databases.open(tenant.id)).sync();
		names.push(databases.nameOf(tenant.id));
	}
	return names;
}

/**
 * One database per organisation next to the host's core database, as
 * `<prefix><id>` on the one `MongoClient` the application connected. A request
 * names its organisation in a header; the scope it gets is that organisation's
 * database, and refuses a viewer who is no member.
 */
export function perOrganization<C, K, T extends Tenant, M>(
	options: PerOrganizationOptions<C, K, T, M>,
): PerOrganizationStore<C, K, T, M> {
	const { core, registry, membership } = options;
	const header = options.header ?? DEFAULT_HEADER;
	const { modules, forModule, migrations, coreMigrations } = bindModules(
		options.modules ?? [],
		options,
	);
	if (
		options.databases !== undefined &&
		(options.database !== undefined ||
			options.size !== undefined ||
			options.configure !== undefined)
	) {
		throw new TypeError(
			'perOrganization: `databases` carries its own naming and wiring, drop `database`, `size` and `configure`',
		);
	}
	const shared = options.databases !== undefined;
	const databases = options.databases ?? ownDatabases(options);

	async function resolve(ref: string): Promise<T | undefined> {
		const text = ref.trim();
		if (!text) return undefined;
		const slug = text.toLowerCase();
		const tenant = isObjectIdString(text)
			? await registry.findById(text)
			: await registry.findBySlug(slug);
		// `provisioning` and `archived` tenants are not resolved: a request never
		// reaches a database that is not ready or that was retired.
		return tenant?.status === 'active' ? tenant : undefined;
	}

	async function tenantOf(request: Request): Promise<Resolution<T>> {
		const ref = request.headers.get(header)?.trim();
		if (!ref) return { kind: 'none' };
		const tenant = await resolve(ref);
		return tenant ? { kind: 'found', tenant } : { kind: 'unknown', ref };
	}

	const idOf = (tenant: string | { readonly id: string }) =>
		typeof tenant === 'string' ? tenant : tenant.id;

	async function prepare(tenantId: string): Promise<void> {
		const mongo = await databases.open(tenantId);
		await mongo.sync();
		await migrate(dbOf(mongo), migrations);
	}

	async function* everyTarget() {
		const all = await registry.list({ withDeleted: true });
		for (const tenant of all) {
			yield { db: dbOf(await databases.open(tenant.id)), migrations };
		}
	}

	async function* tenantTargets() {
		for (const tenant of await registry.list({ withDeleted: true })) {
			yield {
				tenant: tenant.id,
				open: () => databases.open(tenant.id),
			};
		}
	}

	return {
		kind: 'perOrganization',
		core,
		modules,
		forModule,
		header,
		databases,
		resolve,
		tenantOf,
		databaseOf: (tenant) => databases.open(idOf(tenant)),
		async scope(request: Request, viewer: Viewer | null) {
			const found = await tenantOf(request);
			if (found.kind === 'none') throw organizationRequired(header);
			if (found.kind === 'unknown') throw unknownOrganization();
			const { tenant } = found;
			const member = viewer ? await membership(tenant.id, viewer.id) : null;
			// The same answer as an unknown organisation: a caller who is no member
			// learns nothing about which organisations exist.
			if (!viewer || member === null || member === false) {
				throw unknownOrganization();
			}
			const mongo = await databases.open(tenant.id);
			return {
				tenant,
				mongo: mongo.as(viewer.id as MongoActor<C>),
				core,
				member,
			};
		},
		eachTenant: ((fn, options) =>
			eachOf(registry, databases, fn, options)) as EachTenant<C, T>,
		async provision(input, actor) {
			let created: T;
			try {
				created = await registry.create({ ...input }, actor);
			} catch (error) {
				if (error instanceof ConflictError) throw slugTaken(input.slug);
				throw error;
			}
			// A failed database step leaves it `provisioning`: `prepare`, `activate`.
			await prepare(created.id);
			return registry.activate(created, actor);
		},
		prepare,
		activate: (tenantId, actor) => activateTenant(registry, tenantId, actor),
		sync: () => syncAll(options, databases),
		migrate: (mode) =>
			migrateTargets(
				{ db: dbOf(core), migrations: coreMigrations },
				migrations,
				everyTarget,
				mode,
			),
		migrateTenants: (mode) =>
			migrateEachTenant(migrations, tenantTargets, mode),
		// A cache handed in belongs to the host, which closes it.
		close: () => (shared ? Promise.resolve() : databases.close()),
	};
}
