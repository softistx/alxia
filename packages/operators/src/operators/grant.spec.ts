import { describe, expect, it } from 'bun:test';
import { stores } from '../../test/harness';

describe.each(stores)('grant on $name', ({ setup }) => {
	it('makes and then changes an operator, the address in any case', async () => {
		const { operators, log, register } = await setup();
		register('ada');
		const first = await operators.grant({
			email: 'ADA@example.com',
			role: 'viewer',
		});
		const second = await operators.grant({
			email: 'ada@example.com',
			role: 'owner',
		});
		expect(second).toMatchObject({ id: first.id, role: 'owner' });
		expect((await log.page()).items[0]).toMatchObject({
			actor: 'cli:operators:grant',
			action: 'operator.grant',
		});
	});

	it('refuses an account that is missing, unverified or disabled', async () => {
		const { operators, register, disabled } = await setup();
		register('bob', { emailVerified: false });
		register('cy');
		disabled.add('cy');
		const grant = (email: string) => operators.grant({ email, role: 'owner' });
		await expect(grant('no@example.com')).rejects.toThrow('ACCOUNT_NOT_FOUND');
		await expect(grant('bob@example.com')).rejects.toThrow(
			'EMAIL_NOT_VERIFIED',
		);
		await expect(grant('cy@example.com')).rejects.toThrow('ACCOUNT_DISABLED');
	});

	it('does not demote the last owner', async () => {
		const { operators, owner } = await setup();
		const { account } = await owner();
		await expect(
			operators.grant({ email: account.email, role: 'viewer' }),
		).rejects.toThrow('LAST_OWNER');
	});
});
