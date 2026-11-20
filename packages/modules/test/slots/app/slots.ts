import {
	type collectionsOf,
	type coreCollectionsOf,
	type coreMigrationsOf,
	defineModule,
	type jobsOf,
	type migrationsOf,
	resolversOf,
} from '@alxia/modules';

// Type-level regression for typed manifest slots: the host registers them
// once, and the readers return those types with no cast.
interface Migration {
	id: string;
	up: () => Promise<void>;
}
interface CollectionConfig {
	kind: string;
}
interface Scope {
	organizationId: string;
}
// Stands for graxia's `Resolvers<Ctx>` (an index of per-type field maps);
// the package never imports it.
interface Resolvers {
	[type: string]: {
		[field: string]: (parent: any, args: any, ctx: { id: string }) => unknown;
	};
}
type Duration = `${number}${'s' | 'm' | 'h'}`;

declare module '@alxia/modules' {
	interface Register {
		migration: Migration;
		collection: CollectionConfig;
		scope: Scope;
		duration: Duration;
		resolvers: Resolvers;
	}
}

type Equal<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
		? true
		: false;
const assert = <_T extends true>() => {};

const items = defineModule({
	name: 'items',
	collections: { items: { kind: 'items' } },
	coreCollections: { accounts: { kind: 'accounts' } },
	migrations: [{ id: '001', up: async () => {} }],
	coreMigrations: [{ id: 'c1', up: async () => {} }],
	jobs: {
		purge: {
			schedule: { cron: '0 3 * * *', timezone: 'UTC' },
			attempts: 3,
			backoff: { base: '1m' },
			run: async (scope: Scope) => scope.organizationId,
		},
	},
});

assert<Equal<ReturnType<typeof migrationsOf>, Migration[]>>();
assert<Equal<ReturnType<typeof coreMigrationsOf>, Migration[]>>();
assert<
	Equal<ReturnType<typeof collectionsOf>, Record<string, CollectionConfig>>
>();
assert<
	Equal<ReturnType<typeof coreCollectionsOf>, Record<string, CollectionConfig>>
>();
assert<
	Equal<ReturnType<typeof jobsOf>[number]['job']['backoff']['base'], Duration>
>();
assert<
	Equal<Parameters<ReturnType<typeof jobsOf>[number]['job']['run']>[0], Scope>
>();

// A value outside the registered slots is refused.
defineModule({
	name: 'bad',
	// @ts-expect-error not a Migration
	migrations: [{ id: 1 }],
	jobs: {
		x: {
			schedule: { cron: '* * * * *', timezone: 'UTC' },
			attempts: 1,
			// @ts-expect-error not a Duration
			backoff: { base: 'soon' },
			run: async () => {},
		},
	},
});

defineModule({
	name: 'bad-collection',
	// @ts-expect-error not a CollectionConfig
	collections: { x: { kind: 1 } },
});

defineModule({
	name: 'bad-scope',
	jobs: {
		x: {
			schedule: { cron: '* * * * *', timezone: 'UTC' },
			attempts: 1,
			backoff: { base: '1m' },
			// @ts-expect-error run takes a Scope, not a number
			run: async (scope: number) => scope,
		},
	},
});

// graxia's `createSchema()({ resolvers })` takes `R | readonly R[]`.
declare function createSchema(options: {
	resolvers?: Resolvers | readonly Resolvers[];
}): void;

const withResolvers = defineModule({
	name: 'with-resolvers',
	resolvers: { Query: { notes: (_parent, _args, ctx) => ctx.id } },
});

assert<Equal<ReturnType<typeof resolversOf>, Resolvers[]>>();
createSchema({ resolvers: resolversOf([withResolvers, items]) });

defineModule({
	name: 'bad-resolvers',
	// @ts-expect-error a resolver map is an index of per-type field maps
	resolvers: { Query: 1 },
});

export { items };
