import { describe, expect, it } from 'bun:test';
import { stores } from '../../test/harness';

describe.each(stores)('resend on $name', ({ setup }) => {
	it('sends a new token and lifetime, and voids the old one', async () => {
		const { operators, sent, owner, register, advance } = await setup();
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

	it('makes the caller the inviter', async () => {
		const { operators, sent, owner, join, advance } = await setup();
		const { account: ada } = await owner();
		const cy = await join(ada, 'cy', 'owner');
		const made = await operators.invite(ada, {
			email: 'bob@example.com',
			role: 'viewer',
		});
		advance(61_000);
		const again = await operators.resend(cy.account, made.id);
		expect(again.invitedBy).toEqual({
			issuer: cy.account.issuer,
			subject: 'cy',
		});
		expect(sent.at(-1)?.inviter.subject).toBe('cy');
	});

	it('refuses an address that now belongs to an operator', async () => {
		const { operators, owner, register, advance } = await setup();
		const { account: ada } = await owner();
		const bob = register('bob');
		const made = await operators.invite(ada, {
			email: bob.email,
			role: 'viewer',
		});
		await operators.grant({ email: bob.email, role: 'viewer' });
		advance(61_000);
		await expect(operators.resend(ada, made.id)).rejects.toThrow(
			'ALREADY_OPERATOR',
		);
	});

	it('counts an expired invitation it revives against the cap', async () => {
		const { operators, owner, advance } = await setup({ maxPending: 1 });
		const { account: ada } = await owner();
		const old = await operators.invite(ada, {
			email: 'bob@example.com',
			role: 'viewer',
		});
		advance(8 * 24 * 60 * 60 * 1000);
		await operators.invite(ada, { email: 'cy@example.com', role: 'viewer' });
		await expect(operators.resend(ada, old.id)).rejects.toThrow(
			'PENDING_INVITATIONS_LIMIT',
		);
	});

	it('refuses an unknown invitation and a non-owner', async () => {
		const { operators, owner, join } = await setup();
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
