import { describe, expect, it } from 'bun:test';
import { stores } from '../../test/harness';

describe.each(stores)('revokeInvitation on $name', ({ setup }) => {
	it('revokes once, and the token stops working', async () => {
		const { operators, sent, owner, register } = await setup();
		const { account: ada } = await owner();
		const bob = register('bob');
		const made = await operators.invite(ada, {
			email: bob.email,
			role: 'viewer',
		});
		expect(await operators.revokeInvitation(ada, made.id)).toBe(true);
		expect(await operators.revokeInvitation(ada, made.id)).toBe(false);
		await expect(
			operators.accept(sent[0]?.token as string, bob),
		).rejects.toThrow('INVITATION_INVALID');
	});

	it('takes an owner to do it', async () => {
		const { operators, owner, join } = await setup();
		const { account: ada } = await owner();
		const bob = await join(ada, 'bob', 'admin');
		await expect(
			operators.revokeInvitation(bob.account, '0'.repeat(24)),
		).rejects.toThrow('FORBIDDEN');
	});
});
