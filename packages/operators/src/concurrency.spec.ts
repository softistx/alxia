import { describe, expect, it } from 'bun:test';
import { account, stores } from '../test/harness';

const outcomes = async (work: Promise<unknown>[]) =>
	(await Promise.allSettled(work)).map((done) => done.status).sort();

describe.each(stores)('two instances on $name', ({ setup }) => {
	it('keep one owner when two demote each other at once', async () => {
		const { operators, another, owner, join } = await setup();
		const ada = await owner();
		const bob = await join(ada.account, 'bob', 'owner');
		expect(
			await outcomes([
				operators.changeRole(ada.account, bob.operator.id, 'admin'),
				another().changeRole(bob.account, ada.operator.id, 'admin'),
			]),
		).toEqual(['fulfilled', 'rejected']);
		const owners = (await operators.list()).filter(
			(found) => found.role === 'owner',
		);
		expect(owners).toHaveLength(1);
	});

	it('make one operator when one token is accepted twice at once', async () => {
		const { operators, another, sent, owner, register } = await setup();
		const ada = await owner();
		const bob = register('bob');
		await operators.invite(ada.account, { email: bob.email, role: 'viewer' });
		const token = sent[0]?.token as string;
		expect(
			await outcomes([
				operators.accept(token, bob),
				another().accept(token, account('bob')),
			]),
		).toEqual(['fulfilled', 'rejected']);
		expect(await operators.list()).toHaveLength(2);
	});

	it('keep one invitation when one address is invited twice at once', async () => {
		const { operators, another, owner } = await setup();
		const ada = await owner();
		const input = { email: 'bob@example.com', role: 'viewer' as const };
		expect(
			await outcomes([
				operators.invite(ada.account, input),
				another().invite(ada.account, input),
			]),
		).toEqual(['fulfilled', 'rejected']);
		expect(await operators.pending()).toHaveLength(1);
	});
});

describe.each(stores)('log cursors on $name', ({ setup }) => {
	it('refuses one it did not make, or made for other filters', async () => {
		const { log } = await setup();
		for (const id of ['t1', 't2']) {
			await log.record({
				actor: 'iss#ada',
				action: 'tenant.create',
				target: { type: 'tenant', id },
			});
		}
		const { nextCursor } = await log.page({ limit: 1, actor: 'iss#ada' });
		const invalid = { name: 'InvalidCursorError', code: 'INVALID_CURSOR' };
		await expect(log.page({ after: 'nonsense' })).rejects.toMatchObject(
			invalid,
		);
		await expect(
			log.page({ after: nextCursor as string, actor: 'iss#bob' }),
		).rejects.toMatchObject(invalid);
	});
});
