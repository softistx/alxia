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

	it('matches any value of a list, and counts under the same filters', async () => {
		const { log } = await setup();
		await log.record({ ...event('tenant.create', 't1'), tenantId: 't1' });
		await log.record({ ...event('tenant.suspend', 't2'), tenantId: 't2' });
		await log.record(event('tenant.create', 't3', 'iss#bob'));
		await log.record(event('tenant.restore', 't4', 'iss#cat'));
		const check = async (
			query: Parameters<typeof log.count>[0],
			expected: string[],
		) => {
			const found = (await log.page(query)).items.map((e) => e.target.id);
			expect(found.sort()).toEqual(expected);
			expect(await log.count(query)).toBe(expected.length);
		};
		await check(undefined, ['t1', 't2', 't3', 't4']);
		await check({ actor: ['iss#bob', 'iss#cat'] }, ['t3', 't4']);
		await check({ action: ['tenant.suspend', 'tenant.restore'] }, ['t2', 't4']);
		await check({ tenantId: ['t1', 't2'] }, ['t1', 't2']);
		await check({ tenantId: ['t2'] }, ['t2']);
		await check({ actor: [], action: [], tenantId: [] }, [
			't1',
			't2',
			't3',
			't4',
		]);
		await check({ actor: ['iss#ada'], action: ['tenant.create', 'x.y'] }, [
			't1',
		]);
		await check({ actor: 'iss#nobody' }, []);
	});

	it('keeps a cursor across the same choice written otherwise, and no other', async () => {
		const { log, advance } = await setup();
		for (const id of ['t1', 't2', 't3']) {
			await log.record({ ...event('tenant.create', id), tenantId: id });
			advance(1000);
		}
		const all = ['t1', 't2', 't3'];
		const first = await log.page({ tenantId: all, limit: 1 });
		const again = await log.page({
			tenantId: ['t3', 't1', 't2', 't1'],
			limit: 1,
		});
		expect(again.nextCursor).toBe(first.nextCursor);
		const next = await log.page({
			tenantId: ['t2', 't3', 't1'],
			after: first.nextCursor,
		});
		expect(next.items.map((entry) => entry.target.id)).toEqual(['t2', 't1']);
		expect(await log.count({ tenantId: all })).toBe(3);
		await expect(
			log.page({ tenantId: ['t1', 't2'], after: first.nextCursor }),
		).rejects.toMatchObject({ code: 'INVALID_CURSOR' });

		const single = await log.page({ actor: 'iss#ada', limit: 1 });
		const listed = await log.page({ actor: ['iss#ada'], limit: 1 });
		expect(listed.nextCursor).toBe(single.nextCursor);
	});

	it('takes 100 distinct values in a list, and no more', async () => {
		const { log } = await setup();
		const tenantId = Array.from({ length: 101 }, (_, i) => `t${i}`);
		const hundred = tenantId.slice(1);
		expect(await log.count({ tenantId: [...hundred, ...hundred] })).toBe(0);
		await expect(log.count({ tenantId })).rejects.toThrow(RangeError);
		await expect(log.page({ actor: tenantId })).rejects.toThrow(
			'actor takes 100 values at most, not 101',
		);
	});

	it('reads null as no filter, with the cursor no filter gives', async () => {
		const { log, advance } = await setup();
		await log.record({ ...event('tenant.create', 't1'), tenantId: 't1' });
		advance(1000);
		await log.record(event('tenant.create', 't2'));
		const none = { actor: null, action: null, tenantId: null };
		const plain = await log.page({ limit: 1 });
		const nulled = await log.page({ ...none, limit: 1 });
		expect(nulled).toEqual(plain);
		const next = await log.page({ ...none, after: plain.nextCursor });
		expect(next.items.map((entry) => entry.target.id)).toEqual(['t1']);
		expect(await log.count(none)).toBe(2);
	});

	it('refuses a value that is no string rather than widen the result', async () => {
		const { log } = await setup();
		await log.record(event('tenant.create', 't1'));
		const bad: unknown[] = [
			[null],
			[undefined],
			new Array(1),
			['iss#ada', 1],
			1,
			{ $ne: null },
		];
		for (const field of ['actor', 'action', 'tenantId']) {
			for (const value of bad) {
				const query = { [field]: value } as never;
				const message = `${field} takes a string or a list of strings`;
				await expect(log.page(query)).rejects.toThrow(TypeError);
				await expect(log.page(query)).rejects.toThrow(message);
				await expect(log.count(query)).rejects.toThrow(message);
			}
		}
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
			'count',
			'page',
			'prepare',
			'record',
		]);
	});
});
