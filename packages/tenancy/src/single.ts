import type { Mongo, MongoActor } from '@softistx/mongo';
import type { Migration } from '@softistx/mongo/migrations';
import { migrate } from '@softistx/mongo/migrations';
import { visitTenants } from './each-tenant';
import { unknownOrganization } from './errors';
import { dbOf, migrateEachTenant, migrateTargets } from './migrate';
import { bindModules } from './modules';
import type {
	EachTenant,
	MigrateMode,
	MigrationLists,
	Resolution,
	Tenant,
	TenantStore,
	Viewer,
} from './types';

export interface SingleOptions<C, K, T extends Tenant> extends MigrationLists {
	/** The one database. */
	mongo: Mongo<C>;
	/**
	 * The core database, when the host keeps one apart. Default: the same
	 * handle as `mongo`, so core and tenant collections share the database.
	 */
	core?: Mongo<K>;
	/** The fixed tenant (`status` is taken as `active`). */
	tenant: Omit<T, 'status'> & { status?: 'active' };
}

export interface SingleStore<C, K, T extends Tenant>
	extends TenantStore<C, K, T, undefined> {
	readonly kind: 'single';
}

interface Wiring<C, K> {
	mongo: Mongo<C>;
	core: Mongo<K>;
	apart: boolean;
	migrations: Migration[];
	coreMigrations: Migration[];
}

// The core list has its own target only when the core database is apart;
// otherwise the one database runs it first.
function migrateOne<C, K>(
	{ mongo, core, apart, migrations, coreMigrations }: Wiring<C, K>,
	mode: MigrateMode,
) {
	if (apart) {
		return migrateTargets(
			{ db: dbOf(core), migrations: coreMigrations },
			migrations,
			async function* () {
				yield { db: dbOf(mongo), migrations };
			},
			mode,
		);
	}
	const all = [...coreMigrations, ...migrations];
	return migrateTargets(
		undefined,
		all,
		async function* () {
			yield { db: dbOf(mongo), migrations: all };
		},
		mode,
	);
}

/**
 * One database and one fixed tenant, for a host that serves a single
 * organisation. No header and no membership check: the scope always carries the
 * fixed tenant and access is left to permissions. It answers the same contract
 * as `perOrganization`, so code written against `TenantStore` runs on both.
 */
export function single<C, K = C, T extends Tenant = Tenant>(
	options: SingleOptions<C, K, T>,
): SingleStore<C, K, T> {
	const { mongo } = options;
	const core = (options.core ?? mongo) as unknown as Mongo<K>;
	const apart =
		options.core !== undefined &&
		dbOf(core).databaseName !== dbOf(mongo).databaseName;
	const tenant = { ...options.tenant, status: 'active' } as unknown as T;
	const { modules, forModule, migrations, coreMigrations } = bindModules(
		options.modules ?? [],
		options,
	);

	const names = (ref: string) => {
		const text = ref.trim().toLowerCase();
		return (
			text === tenant.id.toLowerCase() || text === tenant.slug.toLowerCase()
		);
	};
	const idOf = (value: string | { readonly id: string }) =>
		typeof value === 'string' ? value : value.id;
	const only = (value: string | { readonly id: string }) => {
		if (idOf(value) !== tenant.id) throw unknownOrganization();
	};

	async function prepare(tenantId: string): Promise<void> {
		only(tenantId);
		await mongo.sync();
		if (apart) await core.sync();
		// With no database apart, the core list runs on the one database too,
		// core first: a module's `coreMigrations` are not lost.
		await migrate(
			dbOf(mongo),
			apart ? migrations : [...coreMigrations, ...migrations],
		);
		if (apart) await migrate(dbOf(core), coreMigrations);
	}

	return {
		kind: 'single',
		core,
		modules,
		forModule,
		async resolve(ref) {
			return names(ref) ? tenant : undefined;
		},
		async tenantOf(): Promise<Resolution<T>> {
			return { kind: 'found', tenant };
		},
		async databaseOf(value) {
			only(value);
			return mongo;
		},
		async scope(_request: Request, viewer: Viewer | null) {
			return {
				tenant,
				mongo: viewer ? mongo.as(viewer.id as MongoActor<C>) : mongo,
				core,
				member: undefined,
			};
		},
		eachTenant: ((fn, options) =>
			visitTenants([tenant], async () => mongo, fn, options)) as EachTenant<
			C,
			T
		>,
		async provision(_input, _actor) {
			await prepare(tenant.id);
			return tenant;
		},
		prepare,
		async sync() {
			await mongo.sync();
			const names = [dbOf(mongo).databaseName];
			if (apart) {
				await core.sync();
				names.unshift(dbOf(core).databaseName);
			}
			return names;
		},
		migrateTenants: (mode) =>
			migrateEachTenant(
				// With no core apart the one database holds both lists.
				apart ? migrations : [...coreMigrations, ...migrations],
				async function* () {
					yield { tenant: tenant.id, open: async () => mongo };
				},
				mode,
			),
		migrate: (mode) =>
			migrateOne({ mongo, core, apart, migrations, coreMigrations }, mode),
		async close() {},
	};
}
