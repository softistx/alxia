import { describe, expect, it } from 'bun:test';
import { stores } from '../test/harness';

const event = (
	action: `${string}.${string}`,
	id: string,
	actor = 'iss#ada',
) => ({
	actor,
	action,
	target: { type: 'tenant', id },
});

describe.each(stores)('createPlatformLog on $name', ({ setup }) => {
	it('records identifiers and reads them newest first, page by page', async () => {
		const { log, advance } = await setup();
		for (const id of ['t1', 't2', 't3']) {
			await log.record({ ...event('tenant.create', id), tenantId: id });
			advance(1000);
		}
		const first = await log.page({ limit: 2 });
		expect(first.items.map((entry) => entry.target.id)).toEqual(['t3', 't2']);
		expect(Object.keys(first.items[0] ?? {}).sort()).toEqual([
			'action',
			'actor',
			'at',
			'id',
			'role',
			'target',
			'tenantId',
		]);
		const next = await log.page({ limit: 2, after: first.nextCursor });
		expect(next.items.map((entry) => entry.target.id)).toEqual(['t1']);
		expect(next.nextCursor).toBeNull();
	});

	it('filters by actor, action and tenant', async () => {
		const { log } = await setup();
		await log.record({ ...event('tenant.create', 't1'), tenantId: 't1' });
		await log.record({ ...event('tenant.suspend', 't2'), tenantId: 't2' });
		await log.record(event('tenant.create', 't3', 'iss#bob'));
		const ids = async (query: Parameters<typeof log.page>[0]) =>
			(await log.page(query)).items.map((entry) => entry.target.id).sort();
		expect(await ids({ actor: 'iss#bob' })).toEqual(['t3']);
		expect(await ids({ action: 'tenant.create' })).toEqual(['t1', 't3']);
		expect(await ids({ tenantId: 't2' })).toEqual(['t2']);
		expect(await ids({ tenantId: 't2', action: 'tenant.create' })).toEqual([]);
	});

	it('refuses an entry that is not an action on a target', async () => {
		const { log } = await setup();
		await expect(log.record(event('Tenant Created.x', 't1'))).rejects.toThrow();
		await expect(log.record(event('tenant.create', ''))).rejects.toThrow();
		expect((await log.page()).items).toEqual([]);
	});

	it('gives 100 entries at most', async () => {
		const { log } = await setup();
		await Promise.all(
			Array.from({ length: 101 }, (_, i) =>
				log.record(event('tenant.create', `t${i}`)),
			),
		);
		expect((await log.page({ limit: 500 })).items).toHaveLength(100);
	});

	it('leaves nothing when its transaction is aborted', async () => {
		const { log, transaction } = await setup();
		await log.prepare();
		await expect(
			transaction(async (context, tx) => {
				await context.record(event('tenant.create', 't1'), tx);
				throw new Error('aborted');
			}),
		).rejects.toThrow('aborted');
		expect((await log.page()).items).toEqual([]);
	});

	it('offers no way to change an entry', async () => {
		expect(Object.keys((await setup()).log).sort()).toEqual([
			'page',
			'prepare',
			'record',
		]);
	});
});
