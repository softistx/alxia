import { describe, expect, test } from 'bun:test';
import { markers } from '../test/contract';
import {
	ACCOUNT_A,
	mongoRegistry,
	openCore,
	register,
	tenantWiring,
	unique,
} from '../test/harness';
import { perOrganization, TenancyError } from '.';

async function setup() {
	const core = await openCore();
	const store = perOrganization({
		core,
		registry: mongoRegistry(core),
		database: unique('org_'),
		configure: await tenantWiring(),
		membership: async () => 'admin',
		migrations: markers('m1'),
	});
	return { core, store };
}

const request = (id: string) =>
	new Request('http://localhost/graphql', {
		headers: { 'x-organization-id': id },
	});

describe('activate', () => {
	test('completes a tenant that prepare left in provisioning', async () => {
		const { core, store } = await setup();
		const org = await register(core, { status: 'provisioning' });
		expect(await store.resolve(org.id)).toBeUndefined();
		await store.prepare(org.id);
		const active = await store.activate(org.id, ACCOUNT_A);
		expect(active.status).toBe('active');
		expect((await mongoRegistry(core).findById(org.id))?.status).toBe('active');
		expect((await store.resolve(org.id))?.id).toBe(org.id);
		const scope = await store.scope(request(org.id), { id: ACCOUNT_A });
		expect(scope.tenant.id).toBe(org.id);
	});

	test('an already active tenant is returned as it is', async () => {
		const { core, store } = await setup();
		const org = await register(core);
		const again = await store.activate(org.id, ACCOUNT_A);
		expect(again.status).toBe('active');
		expect(again.version).toBe(org.version);
		await store.activate(org.id, ACCOUNT_A);
	});

	test('an unknown tenant is an unknown-organization refusal', async () => {
		const { store } = await setup();
		const error = (await store
			.activate('64b7f0f0f0f0f0f0f0f0f0f0', ACCOUNT_A)
			.catch((e) => e)) as TenancyError;
		expect(error).toBeInstanceOf(TenancyError);
		expect(error.code).toBe('tenancy.errors.unknown-organization');
		expect(error.status).toBe(404);
	});

	test('an archived tenant is not reactivated', async () => {
		const { core, store } = await setup();
		const org = await register(core, { status: 'archived' });
		const error = (await store
			.activate(org.id, ACCOUNT_A)
			.catch((e) => e)) as TenancyError;
		expect(error.code).toBe('tenancy.errors.unknown-organization');
		expect((await mongoRegistry(core).findById(org.id))?.status).toBe(
			'archived',
		);
	});

	test('a concurrent activation that wins the race is not an error', async () => {
		const { core, store } = await setup();
		const org = await register(core, { status: 'provisioning' });
		const registry = mongoRegistry(core);
		const inner = registry.activate.bind(registry);
		const racing = perOrganization({
			core,
			registry: {
				...registry,
				findById: registry.findById,
				findBySlug: registry.findBySlug,
				list: registry.list,
				create: registry.create,
				async activate(tenant, actor) {
					await inner(tenant, actor);
					throw new Error('version conflict');
				},
			},
			database: unique('org_'),
			configure: await tenantWiring(),
			membership: async () => 'admin',
		});
		const result = await racing.activate(org.id, ACCOUNT_A);
		expect(result.status).toBe('active');
		await store.close();
		await racing.close();
	});

	test('a registry failure that leaves the tenant provisioning is rethrown', async () => {
		const { core } = await setup();
		const org = await register(core, { status: 'provisioning' });
		const registry = mongoRegistry(core);
		const failing = perOrganization({
			core,
			registry: {
				...registry,
				activate: async () => {
					throw new Error('boom');
				},
			},
			database: unique('org_'),
			configure: await tenantWiring(),
			membership: async () => 'admin',
		});
		await expect(failing.activate(org.id, ACCOUNT_A)).rejects.toThrow('boom');
		await failing.close();
	});
});
