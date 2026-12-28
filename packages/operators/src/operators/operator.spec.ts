import { describe, expect, it } from 'bun:test';
import { account, stores } from '../../test/harness';

describe.each(stores)('require on $name', ({ setup }) => {
	it('answers the operator whose role holds the permission', async () => {
		const { operators, owner } = await setup();
		const { account: ada, operator } = await owner();
		expect(await operators.require(ada, 'manage')).toEqual(operator);
	});

	it('refuses a stranger, and the same subject from another issuer', async () => {
		const { operators, owner } = await setup();
		await owner();
		await expect(operators.require(account('eve'), 'view')).rejects.toThrow(
			'FORBIDDEN',
		);
		await expect(
			operators.require(
				account('ada', { issuer: 'https://other.example' }),
				'view',
			),
		).rejects.toThrow('FORBIDDEN');
	});

	it('says a stranger is not an operator', async () => {
		const { operators, owner } = await setup();
		await owner();
		await expect(
			operators.require(account('eve'), 'view'),
		).rejects.toMatchObject({
			code: 'FORBIDDEN',
			status: 403,
			message: 'FORBIDDEN',
			reason: 'not-operator',
		});
	});

	it('says an operator whose role is too low is refused for the role', async () => {
		const { operators, owner, join } = await setup();
		const ada = await owner();
		const bob = await join(ada.account, 'bob', 'viewer');
		const refused = {
			code: 'FORBIDDEN',
			status: 403,
			message: 'FORBIDDEN',
			reason: 'role',
		};
		await expect(
			operators.require(bob.account, 'manage'),
		).rejects.toMatchObject(refused);
		await expect(
			operators.revoke(bob.account, ada.operator.id),
		).rejects.toMatchObject(refused);
	});

	it('says an owner who cannot sign in any more is inactive', async () => {
		const { operators, owner, join, disabled } = await setup();
		const ada = await owner();
		const bob = await join(ada.account, 'bob', 'owner');
		disabled.add('bob');
		await expect(
			operators.revoke(bob.account, ada.operator.id),
		).rejects.toMatchObject({
			code: 'FORBIDDEN',
			status: 403,
			message: 'FORBIDDEN',
			reason: 'inactive',
		});
	});

	it('refuses every mutation of an owner who cannot sign in any more', async () => {
		const { operators, owner, join, disabled } = await setup();
		const ada = await owner();
		const bob = await join(ada.account, 'bob', 'owner');
		const made = await operators.invite(ada.account, {
			email: 'cy@example.com',
			role: 'viewer',
		});
		disabled.add('bob');
		const by = bob.account;
		for (const mutation of [
			() => operators.changeRole(by, ada.operator.id, 'viewer'),
			() => operators.revoke(by, ada.operator.id),
			() => operators.invite(by, { email: 'd@example.com', role: 'viewer' }),
			() => operators.resend(by, made.id),
			() => operators.revokeInvitation(by, made.id),
		]) {
			await expect(mutation()).rejects.toThrow('FORBIDDEN');
		}
	});
});
