import { describe, expect, it } from 'bun:test';
import { setup } from '../../test/harness';

describe('changeRole', () => {
	it('changes a role and logs it once', async () => {
		const { operators, log, owner, join, advance } = setup();
		const { account: ada } = await owner();
		const bob = await join(ada, 'bob', 'viewer');
		advance(1000);
		const changed = await operators.changeRole(ada, bob.operator.id, 'admin');
		expect(changed.role).toBe('admin');
		await operators.changeRole(ada, bob.operator.id, 'admin');
		expect(
			(await log.page({ action: 'operator.changeRole' })).items,
		).toHaveLength(1);
	});

	it('takes an owner to do it', async () => {
		const { operators, owner, join } = setup();
		const ada = await owner();
		const bob = await join(ada.account, 'bob', 'admin');
		await expect(
			operators.changeRole(bob.account, bob.operator.id, 'owner'),
		).rejects.toThrow('FORBIDDEN');
	});

	it('refuses an unknown operator and a disabled new owner', async () => {
		const { operators, owner, join, disabled } = setup();
		const { account: ada } = await owner();
		const bob = await join(ada, 'bob', 'admin');
		disabled.add('bob');
		await expect(
			operators.changeRole(ada, bob.operator.id, 'owner'),
		).rejects.toThrow('ACCOUNT_DISABLED');
		await expect(
			operators.changeRole(ada, '0'.repeat(24), 'admin'),
		).rejects.toThrow('NOT_FOUND');
	});
});
