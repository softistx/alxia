import {
	type collectionsOf,
	type coreCollectionsOf,
	type coreMigrationsOf,
	defineModule,
	type jobsOf,
	type migrationsOf,
	resolversOf,
} from '@softistx/alxia-modules';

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
type Duration = `${number}${'s' | 'm' | 'h'}`;

declare module '@softistx/alxia-modules' {
	interface Register {
		migration: Migration;
		collection: CollectionConfig;
		scope: Scope;
		duration: Duration;
		resolvers: Resolvers<AppCtx>;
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

// A stand-in for graxia 0.12's schema types, so this package needs no graxia
// dependency. It mirrors packages/core/src/schema/types.ts of softistx/graxia
// (`@softistx/graxia`, dist/schema/types.d.ts): when that shape changes, update
// this copy. Known simplifications: `info` is `unknown`, a scalar is the
// `{ serialize }` shape instead of `GraphQLScalarType`, and `SchemaOptions`
// has no `typeDefs`.
interface GraphQLScalarTypeLike {
	serialize(value: unknown): unknown;
}
type MapResolver<Ctx, Result = unknown> = (
	parent: any,
	args: any,
	ctx: Ctx,
	info: unknown,
) => Result | Promise<Result>;
type SubscriptionFieldResolver<Ctx> = {
	resolve?: MapResolver<Ctx>;
	subscribe?: MapResolver<Ctx, AsyncIterable<unknown>>;
};
type TypeResolvers<Ctx> = {
	[field: string]:
		| MapResolver<Ctx>
		| SubscriptionFieldResolver<Ctx>
		| undefined;
} & {
	__resolveType?: (
		value: any,
		ctx: any,
		info: any,
		abstractType: any,
	) => string | undefined | null | Promise<string | undefined | null>;
	__isTypeOf?: (value: any, ctx: any, info: any) => boolean | Promise<boolean>;
};
type EnumValues = Record<string, string | number>;
type Resolvers<Ctx> = {
	[type: string]: TypeResolvers<Ctx> | GraphQLScalarTypeLike | EnumValues;
};
type SchemaOptions<R> = { resolvers?: R | readonly R[] };
type Fn = (...args: any[]) => any;
type IsAny<T> = 0 extends 1 & T ? true : false;
type ValueFns<V> =
	IsAny<V> extends true
		? never
		: V extends Fn
			? V
			: V extends { subscribe?: infer S; resolve?: infer R }
				? Extract<S | R, Fn>
				: never;
type MapFns<M> = M extends GraphQLScalarTypeLike
	? never
	: M extends object
		? ValueFns<M[Exclude<keyof M, `__${string}`>]>
		: never;
type CtxOfFn<F> = F extends (p: any, a: any, c: infer C, ...rest: any[]) => any
	? IsAny<C> extends true
		? never
		: C
	: never;
type Intersect<U> = (U extends unknown ? (u: U) => void : never) extends (
	u: infer I,
) => void
	? I
	: never;
type ResolversContext<R> = [
	Intersect<CtxOfFn<{ [T in keyof R]-?: MapFns<NonNullable<R[T]>> }[keyof R]>>,
] extends [never]
	? unknown
	: Intersect<
			CtxOfFn<{ [T in keyof R]-?: MapFns<NonNullable<R[T]>> }[keyof R]>
		>;
type ContextCheck<Ctx, R> = unknown extends Ctx
	? unknown
	: [Ctx] extends [ResolversContext<R>]
		? unknown
		: { resolvers: { mismatch: ResolversContext<R> } };
declare function createSchema<Ctx = unknown, R = Resolvers<Ctx>>(): (
	options: SchemaOptions<R> & ContextCheck<Ctx, R>,
) => void;

interface AppCtx {
	id: string;
}
interface OtherCtx {
	tenant: number;
}

const withResolvers = defineModule({
	name: 'with-resolvers',
	resolvers: {
		Query: { notes: (_parent, _args, ctx) => ctx.id },
		Note: { __resolveType: () => 'Note' },
		Subscription: {
			changed: {
				subscribe: async function* (_parent, _args, ctx) {
					yield ctx.id;
				},
			},
		},
	},
});

assert<Equal<ReturnType<typeof resolversOf>, Resolvers<AppCtx>[]>>();
createSchema<AppCtx>()({ resolvers: resolversOf([withResolvers, items]) });
// @ts-expect-error these resolvers expect an AppCtx, not an OtherCtx
createSchema<OtherCtx>()({ resolvers: resolversOf([withResolvers]) });

const asyncResolvers = defineModule({
	name: 'async-resolvers',
	resolvers: {
		Node: {
			__resolveType: async () => 'Note',
			__isTypeOf: async () => true,
		},
	},
});
createSchema<AppCtx>()({ resolvers: resolversOf([asyncResolvers]) });

defineModule({
	name: 'bad-resolvers',
	// @ts-expect-error a resolver map is an index of per-type field maps
	resolvers: { Query: 1 },
});

export { items };
