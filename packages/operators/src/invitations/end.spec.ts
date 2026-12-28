import { describe, expect, it } from 'bun:test';
import { stores } from '../../test/harness';
import { actorOf } from '../account';

describe.each(stores)('ending invitations on $name', ({ setup }) => {
	async function invitedByBob() {
		const context = await setup();
		const { account: ada } = await context.owner();
		const bob = await context.join(ada, 'bob', 'owner');
		const made = await context.operators.invite(bob.account, {
			email: 'cy@example.com',
			role: 'viewer',
		});
		const entries = async () =>
			(await context.log.page({ action: 'operator.revokeInvitation' })).items;
		return { ...context, ada, bob, made, entries };
	}

	it('revokes what a demoted owner had invited, by changeRole', async () => {
		const { operators, ada, bob, made, entries } = await invitedByBob();
		await operators.changeRole(ada, bob.operator.id, 'admin');
		expect(await operators.pending()).toEqual([]);
		expect(await entries()).toMatchObject([
			{ actor: actorOf(ada), target: { id: made.id } },
		]);
	});

	it('revokes what a demoted owner had invited, by grant', async () => {
		const { operators, bob, entries } = await invitedByBob();
		await operators.grant({ email: bob.account.email, role: 'viewer' });
		expect(await operators.pending()).toEqual([]);
		expect(await entries()).toHaveLength(1);
	});

	it('revokes what a revoked operator had invited', async () => {
		const { operators, ada, bob, entries } = await invitedByBob();
		await operators.revoke(ada, bob.operator.id);
		expect(await operators.pending()).toEqual([]);
		expect(await entries()).toHaveLength(1);
	});

	it('logs the invitation a new invite replaces', async () => {
		const { operators, ada, made, advance, entries } = await invitedByBob();
		advance(61_000);
		await operators.invite(ada, { email: made.email, role: 'viewer' });
		expect(await entries()).toMatchObject([{ target: { id: made.id } }]);
	});

	it('dates the end, for the TTL index', async () => {
		const { operators, ada, made, storedInvitations } = await invitedByBob();
		await operators.revokeInvitation(ada, made.id);
		const ended = (await storedInvitations()).filter(
			(stored) => stored.endedAt instanceof Date,
		);
		// The accepted one of bob, and this one.
		expect(ended).toHaveLength(2);
	});
});
