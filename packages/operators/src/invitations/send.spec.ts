import { describe, expect, it } from 'bun:test';
import { setup } from '../../test/harness';

describe('sending', () => {
	it('answers before the e-mail is sent', async () => {
		const queued: (() => Promise<void>)[] = [];
		const { operators, owner, sent } = setup({
			background: (task) => {
				queued.push(task);
			},
		});
		const { account } = await owner();
		await operators.invite(account, {
			email: 'bob@example.com',
			role: 'admin',
		});
		expect(sent).toEqual([]);
		await queued[0]?.();
		expect(sent).toHaveLength(1);
	});

	it('reports a failed send by the error name, and keeps the invitation', async () => {
		const failures: unknown[] = [];
		const { operators, owner, settled } = setup({
			mail: {
				invitation: async () => {
					throw new RangeError('bob@example.com bounced');
				},
				failed: (failure) => {
					failures.push(failure);
				},
			},
		});
		const { account } = await owner();
		const made = await operators.invite(account, {
			email: 'bob@example.com',
			role: 'admin',
		});
		await settled();
		expect(failures).toEqual([{ invitationId: made.id, error: 'RangeError' }]);
		expect(await operators.pending()).toHaveLength(1);
	});

	it('never fails when the report or the background throws', async () => {
		const queued: (() => Promise<void>)[] = [];
		const failing = {
			invitation: async () => {
				throw new RangeError('bounced');
			},
			failed: () => {
				throw new Error('no logger');
			},
		};
		const later = setup({
			mail: failing,
			background: (task) => {
				queued.push(task);
			},
		});
		const { account } = await later.owner();
		const input = { email: 'bob@example.com', role: 'admin' as const };
		await later.operators.invite(account, input);
		await expect(queued[0]?.()).resolves.toBeUndefined();

		const refused = setup({
			mail: failing,
			background: () => {
				throw new Error('queue is full');
			},
		});
		const ada = await refused.owner();
		await refused.operators.invite(ada.account, input);
		expect(await refused.operators.pending()).toHaveLength(1);
	});
});
