import { describe, expect, it } from 'bun:test';
import { setup } from '../../test/harness';

describe('resend', () => {
	it('sends a new token and lifetime, and voids the old one', async () => {
		const { operators, sent, owner, register, advance } = setup();
		const { account: ada } = await owner();
		const bob = register('bob');
		const made = await operators.invite(ada, {
			email: bob.email,
			role: 'viewer',
		});
		await expect(operators.resend(ada, made.id)).rejects.toThrow(
			'INVITE_TOO_SOON',
		);
		advance(8 * 24 * 60 * 60 * 1000);
		const again = await operators.resend(ada, made.id);
		expect(again.expiresAt.getTime()).toBeGreaterThan(made.expiresAt.getTime());
		await expect(
			operators.accept(sent[0]?.token as string, bob),
		).rejects.toThrow('INVITATION_INVALID');
		await operators.accept(sent[1]?.token as string, bob);
		advance(61_000);
		await expect(operators.resend(ada, made.id)).rejects.toThrow(
			'INVITATION_NOT_PENDING',
		);
	});

	it('refuses an unknown invitation and a non-owner', async () => {
		const { operators, owner, join } = setup();
		const { account: ada } = await owner();
		const bob = await join(ada, 'bob', 'admin');
		await expect(operators.resend(ada, '0'.repeat(24))).rejects.toThrow(
			'NOT_FOUND',
		);
		await expect(operators.resend(bob.account, '0'.repeat(24))).rejects.toThrow(
			'FORBIDDEN',
		);
	});
});
