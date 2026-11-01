import { describe, expect, expectTypeOf, test } from 'bun:test';
import {
	mongoRegistry,
	openCore,
	openTenantDb,
	register,
	tenantWiring,
	unique,
} from '../test/harness';
import {
	createTenantDatabases,
	perOrganization,
	single,
	type TenantResult,
} from '.';

// A cache whose `open` fails for the tenants named in `broken`.
async function setup(broken: Set<string> = new Set()) {
	const core = await openCore();
	const real = createTenantDatabases({
		database: unique('org_'),
		configure: await tenantWiring(),
	});
	const databases = {
		...real,
		open: async (id: Parameters<typeof real.open>[0]) => {
			if (broken.has(String(id))) throw new Error(`unreachable ${id}`);
			return real.open(id);
		},
	};
	const store = perOrganization({
		core,
		registry: mongoRegistry(core),
		membership: async () => 'admin' as const,
		databases,
	});
	return { core, store };
}

describe('eachTenant types', () => {
	test('the overloads infer the default, collected and union shapes', async () => {
		const { store } = await setup();
		const fn = async () => 1;
		const plain: number[] = await store.eachTenant(fn);
		const collected = await store.eachTenant(fn, { onError: 'collect' });
		const first = collected[0];
		if (first?.ok) expectTypeOf(first.value).toEqualTypeOf<number>();
		type Visited = (typeof collected)[number]['tenant'];
		expectTypeOf(collected).toEqualTypeOf<TenantResult<Visited, number>[]>();
		const mode = 'collect' as 'throw' | 'collect';
		const either = await store.eachTenant(fn, { onError: mode });
		expectTypeOf(either).toEqualTypeOf<
			number[] | TenantResult<Visited, number>[]
		>();
		// @ts-expect-error not an `onError` mode
		store.eachTenant(fn, { onError: 'ignore' }).catch(() => {});
		expect(plain).toBeArray();
	});
});

describe("eachTenant({ onError: 'collect' })", () => {
	test('a tenant whose database cannot be opened is a failure, the later ones are still visited', async () => {
		const broken = new Set<string>();
		const { core, store } = await setup(broken);
		const tenants = [
			await register(core),
			await register(core),
			await register(core),
		];
		const ids = tenants.map((t) => t.id).sort();
		const [first, second, third] = ids as [string, string, string];
		broken.add(second);
		const visited: string[] = [];
		const results = await store.eachTenant(
			async (t) => {
				visited.push(t.id);
				return t.slug;
			},
			{ onError: 'collect' },
		);
		expect(results).toHaveLength(3);
		const bad = results.find((r) => !r.ok);
		expect(bad).toMatchObject({ ok: false, tenant: { id: second } });
		expect(bad && !bad.ok && (bad.error as Error).message).toContain(
			'unreachable',
		);
		expect(
			results
				.filter((r) => r.ok)
				.map((r) => r.tenant.id)
				.sort(),
		).toEqual([first, third].sort());
		expect(visited.sort()).toEqual([first, third].sort());
	});

	test('fn throwing for one tenant is a failure, the others carry their value', async () => {
		const { core, store } = await setup();
		const [a, b] = [await register(core), await register(core)];
		const results = await store.eachTenant(
			async (t) => {
				if (t.id === a.id) throw new Error('boom');
				return 42;
			},
			{ onError: 'collect' },
		);
		const byId = new Map(results.map((r) => [r.tenant.id, r]));
		expect(byId.get(a.id)).toMatchObject({ ok: false });
		expect(byId.get(b.id)).toEqual({
			ok: true,
			tenant: expect.anything(),
			value: 42,
		});
	});

	test('the default mode still rejects on the first failure and stops', async () => {
		const { core, store } = await setup();
		await register(core);
		await register(core);
		const visited: string[] = [];
		await expect(
			store.eachTenant(async (t) => {
				visited.push(t.id);
				throw new Error('first');
			}),
		).rejects.toThrow('first');
		expect(visited).toHaveLength(1);
	});

	test('the default mode stops at a tenant whose database cannot be opened', async () => {
		const broken = new Set<string>();
		const { core, store } = await setup(broken);
		const ids = [
			await register(core),
			await register(core),
			await register(core),
		]
			.map((t) => t.id)
			.sort();
		broken.add(ids[0] as string);
		const visited: string[] = [];
		await expect(
			store.eachTenant(async (t) => {
				visited.push(t.id);
			}),
		).rejects.toThrow('unreachable');
		expect(visited).toEqual([]);
	});

	test('the single store collects too', async () => {
		const store = single({
			mongo: await openTenantDb(),
			tenant: { id: 'only', slug: 'only', name: 'Only' },
		});
		const results = await store.eachTenant(
			async () => {
				throw new Error('nope');
			},
			{ onError: 'collect' },
		);
		expect(results).toMatchObject([{ ok: false, tenant: { id: 'only' } }]);
	});
});
