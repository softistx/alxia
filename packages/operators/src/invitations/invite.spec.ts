import { describe, expect, it } from 'bun:test';
import { stores } from '../../test/harness';

describe.each(stores)('invite on $name', ({ setup }) => {
	it('grants nothing, even to an address that has an account', async () => {
		const { operators, sent, owner, register, storedInvitations } =
			await setup();
		const { account: ada } = await owner();
		const bob = register('bob');
		const made = await operators.invite(ada, {
			email: ' Bob@Example.com ',
			role: 'admin',
		});
		expect(made).toMatchObject({ email: bob.email, status: 'pending' });
		expect(Object.keys(made)).not.toContain('tokenHash');
		expect(await operators.roleOf(bob)).toBeNull();
		const [stored] = await storedInvitations();
		expect(stored).toBeDefined();
		const secret = sent[0]?.token.split('.')[1] as string;
		expect(JSON.stringify(stored)).not.toContain(secret);
		expect(sent[0]).toMatchObject({
			email: bob.email,
			inviter: { email: ada.email },
		});
	});

	it('refuses an operator, a bad address and a non-owner', async () => {
		const { operators, owner, join } = await setup();
		const { account: ada } = await owner();
		const bob = await join(ada, 'bob', 'admin');
		const invite = (by: typeof ada, email: string) =>
			operators.invite(by, { email, role: 'viewer' });
		await expect(invite(ada, bob.account.email)).rejects.toThrow(
			'ALREADY_OPERATOR',
		);
		await expect(invite(ada, 'nope')).rejects.toThrow('EMAIL_INVALID');
		await expect(invite(bob.account, 'c@example.com')).rejects.toThrow(
			'FORBIDDEN',
		);
	});

	it('waits out the cooldown, then replaces the invitation', async () => {
		const { operators, sent, owner, register, advance } = await setup();
		const { account: ada } = await owner();
		const bob = register('bob');
		const input = { email: bob.email, role: 'viewer' as const };
		const first = await operators.invite(ada, input);
		advance(10_000);
		await expect(operators.invite(ada, input)).rejects.toMatchObject({
			code: 'INVITE_TOO_SOON',
			retryAfter: 50,
		});
		await operators.revokeInvitation(ada, first.id);
		await expect(operators.invite(ada, input)).rejects.toThrow(
			'INVITE_TOO_SOON',
		);
		advance(50_000);
		await operators.invite(ada, input);
		expect(await operators.pending()).toHaveLength(1);
		await expect(
			operators.accept(sent[0]?.token as string, bob),
		).rejects.toThrow('INVITATION_INVALID');
	});

	it('sends once when the same address is invited twice at once', async () => {
		const { operators, another, sent, owner } = await setup();
		const { account: ada } = await owner();
		const input = { email: 'bob@example.com', role: 'viewer' as const };
		const results = await Promise.allSettled([
			operators.invite(ada, input),
			another().invite(ada, input),
		]);
		expect(results.filter((one) => one.status === 'fulfilled')).toHaveLength(1);
		expect(sent).toHaveLength(1);
	});

	it('caps the pending invitations that have not expired', async () => {
		const { operators, owner, advance } = await setup({ maxPending: 1 });
		const { account: ada } = await owner();
		const invite = (email: string) =>
			operators.invite(ada, { email, role: 'viewer' });
		await invite('a@example.com');
		await expect(invite('b@example.com')).rejects.toThrow(
			'PENDING_INVITATIONS_LIMIT',
		);
		advance(8 * 24 * 60 * 60 * 1000);
		await invite('b@example.com');
	});

	it('counts a re-invite of an expired address against the cap', async () => {
		const { operators, owner, advance } = await setup({ maxPending: 1 });
		const { account: ada } = await owner();
		const bob = { email: 'bob@example.com', role: 'viewer' as const };
		await operators.invite(ada, bob);
		advance(8 * 24 * 60 * 60 * 1000);
		await operators.invite(ada, { email: 'cy@example.com', role: 'viewer' });
		await expect(operators.invite(ada, bob)).rejects.toThrow(
			'PENDING_INVITATIONS_LIMIT',
		);
	});
});
