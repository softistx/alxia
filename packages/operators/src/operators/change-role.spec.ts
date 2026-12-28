import { describe, expect, it } from 'bun:test';
import { stores } from '../../test/harness';
import { actorOf } from '../account';

describe.each(stores)('changeRole on $name', ({ setup }) => {
	it('changes a role and logs it once', async () => {
		const { operators, log, owner, join, advance } = await setup();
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
		const { operators, owner, join } = await setup();
		const ada = await owner();
		const bob = await join(ada.account, 'bob', 'admin');
		await expect(
			operators.changeRole(bob.account, bob.operator.id, 'owner'),
		).rejects.toThrow('FORBIDDEN');
	});

	it('refuses an unknown operator and a disabled new owner', async () => {
		const { operators, owner, join, disabled } = await setup();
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

	it('logs the account as the target, with the role given', async () => {
		const { operators, owner, join, log } = await setup();
		const { account: ada } = await owner();
		const bob = await join(ada, 'bob', 'viewer');
		await operators.changeRole(ada, bob.operator.id, 'admin');
		const about = async (action: string) =>
			(await log.page({ action })).items[0];
		const target = { type: 'operator', id: actorOf(bob.account) };
		expect(await about('operator.changeRole')).toMatchObject({
			target,
			role: 'admin',
		});
		expect(await about('operator.accept')).toMatchObject({
			target,
			role: 'viewer',
		});
		expect(await about('operator.invite')).toMatchObject({ role: 'viewer' });
		expect(await about('operator.grant')).toMatchObject({
			target: { id: actorOf(ada) },
			role: 'owner',
		});
		await operators.revoke(ada, bob.operator.id);
		expect(await about('operator.revoke')).toMatchObject({
			target,
			role: null,
		});
	});
});
