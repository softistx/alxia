import { describe, expect, it } from 'bun:test';
import { account, stores } from '../../test/harness';
import type { Role } from '../roles';

describe.each(stores)('accept on $name', ({ setup }) => {
	async function invited(role: Role = 'admin') {
		const context = await setup();
		const ada = await context.owner();
		const bob = context.register('bob');
		const made = await context.operators.invite(ada.account, {
			email: bob.email,
			role,
		});
		return {
			...context,
			ada,
			bob,
			made,
			token: context.sent[0]?.token as string,
		};
	}

	it('makes an operator with the invited role, once', async () => {
		const { operators, bob, token } = await invited();
		const operator = await operators.accept(token, bob);
		expect(operator).toMatchObject({ role: 'admin', subject: 'bob' });
		await expect(operators.accept(token, bob)).rejects.toThrow(
			'INVITATION_INVALID',
		);
		await expect(operators.accept(token, account('eve'))).rejects.toThrow(
			'INVITATION_INVALID',
		);
	});

	it('is used once when two accounts race for it', async () => {
		const { operators, another, bob, token } = await invited();
		const twin = account('bob2', { email: bob.email });
		const results = await Promise.allSettled([
			operators.accept(token, bob),
			another().accept(token, twin),
		]);
		expect(results.filter((one) => one.status === 'fulfilled')).toHaveLength(1);
		expect(await operators.list()).toHaveLength(2);
	});

	it('needs the invited address, verified, on an enabled account', async () => {
		const { operators, bob, token, disabled } = await invited();
		await expect(
			operators.accept(token, { ...bob, emailVerified: false }),
		).rejects.toThrow('EMAIL_NOT_VERIFIED');
		await expect(
			operators.accept(token, { ...bob, email: 'eve@example.com' }),
		).rejects.toThrow('EMAIL_MISMATCH');
		disabled.add('bob');
		await expect(operators.accept(token, bob)).rejects.toThrow(
			'ACCOUNT_DISABLED',
		);
		disabled.delete('bob');
		await operators.accept(token, { ...bob, email: 'BOB@example.com' });
	});

	it('refuses a wrong, malformed or expired token', async () => {
		const { operators, bob, token, made, advance } = await invited();
		await expect(
			operators.accept(`${made.id}.${'a'.repeat(43)}`, bob),
		).rejects.toThrow('INVITATION_INVALID');
		await expect(operators.accept('nope', bob)).rejects.toThrow(
			'INVITATION_INVALID',
		);
		advance(7 * 24 * 60 * 60 * 1000);
		await expect(operators.accept(token, bob)).rejects.toThrow(
			'INVITATION_INVALID',
		);
	});

	it('refuses a token whose id is of the other store', async () => {
		const { operators, bob } = await invited();
		for (const id of [
			'0123456789abcdef01234567',
			'0198c0de-7a1b-7c2d-9e3f-0a1b2c3d4e5f',
		]) {
			await expect(
				operators.accept(`${id}.${'a'.repeat(43)}`, bob),
			).rejects.toThrow('INVITATION_INVALID');
		}
	});

	it('does not change the role of one who is already an operator', async () => {
		const { operators, bob, token } = await invited('owner');
		await operators.grant({ email: bob.email, role: 'viewer' });
		await expect(operators.accept(token, bob)).rejects.toThrow(
			'ALREADY_OPERATOR',
		);
		expect(await operators.roleOf(bob)).toBe('viewer');
	});

	it('refuses an owner invitation whose inviter is no longer an owner', async () => {
		const { operators, bob, token, ada, join } = await invited('owner');
		const cy = await join(ada.account, 'cy', 'owner');
		await operators.changeRole(cy.account, ada.operator.id, 'admin');
		await expect(operators.accept(token, bob)).rejects.toThrow(
			'INVITATION_INVALID',
		);
	});

	it('refuses an owner invitation whose inviter is disabled', async () => {
		const { operators, bob, token, disabled } = await invited('owner');
		disabled.add('ada');
		await expect(operators.accept(token, bob)).rejects.toThrow(
			'INVITATION_INVALID',
		);
	});

	it('either accepts or is revoked, never both', async () => {
		const seen = new Set<string>();
		for (let round = 0; round < 8; round += 1) {
			const { operators, another, ada, bob, made, token, log } =
				await invited();
			const other = another();
			await other.prepare();
			const accepting = () => operators.accept(token, bob);
			const revoking = () => other.revokeInvitation(ada.account, made.id);
			const [accepted, revoked] = await Promise.allSettled(
				round % 2
					? [accepting(), revoking()]
					: [revoking(), accepting()].reverse(),
			);
			const wasRevoked =
				revoked?.status === 'fulfilled' && revoked.value === true;
			expect(accepted?.status === 'fulfilled').toBe(!wasRevoked);
			expect((await operators.roleOf(bob)) !== null).toBe(!wasRevoked);
			expect(
				(await log.page({ action: 'operator.accept' })).items,
			).toHaveLength(wasRevoked ? 0 : 1);
			seen.add(wasRevoked ? 'revoked' : 'accepted');
		}
		expect(seen.size).toBeGreaterThan(0);
	});
});
