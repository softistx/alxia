import { describe, expect, it } from 'bun:test';
import { account, stores } from '../test/harness';
import { operatorsGrant } from './grant-command';
import { requireTenantAccess } from './tenant-status';

describe.each(stores)('createOperators on $name', ({ setup }) => {
	it('grants, invites, accepts, changes a role, revokes, suspends and logs', async () => {
		const { operators, log, sent, register, advance, settled } = await setup();
		const ada = register('ada');
		const lines: string[] = [];
		const code = await operatorsGrant(['--email', ada.email], {
			operators,
			print: (line) => lines.push(line),
		});
		expect(code).toBe(0);

		const bob = account('bob');
		await operators.invite(ada, { email: bob.email, role: 'viewer' });
		await settled();
		advance(1000);
		const joined = await operators.accept(sent[0]?.token as string, bob);
		advance(1000);
		await operators.changeRole(ada, joined.id, 'admin');
		expect((await operators.require(bob, 'tenants')).role).toBe('admin');
		await expect(operators.require(bob, 'manage')).rejects.toThrow('FORBIDDEN');
		advance(1000);
		expect(await operators.revoke(ada, joined.id)).toBe(true);
		expect(await operators.roleOf(bob)).toBeNull();

		advance(1000);
		await operators.require(ada, 'tenants');
		await log.record({
			actor: 'https://id.example#ada',
			action: 'tenant.suspend',
			target: { type: 'tenant', id: 't1' },
			tenantId: 't1',
		});
		expect(() => requireTenantAccess('suspended', 'write')).toThrow(
			'TENANT_SUSPENDED',
		);

		const { items } = await log.page();
		expect(items.map((entry) => entry.action)).toEqual([
			'tenant.suspend',
			'operator.revoke',
			'operator.changeRole',
			'operator.accept',
			'operator.invite',
			'operator.grant',
		]);
		const written = JSON.stringify(items);
		expect(written).not.toContain('@');
		expect(written).not.toContain(sent[0]?.token as string);
	});

	it('fails the mutation and changes nothing when the log write fails', async () => {
		const { options, another, register, operators } = await setup();
		const ada = register('ada');
		await operators.grant({ email: ada.email, role: 'owner' });
		options.audit = {
			prepare: async () => {},
			record: async () => {
				throw new Error('log down');
			},
		};
		const bob = register('bob');
		await expect(
			another().grant({ email: bob.email, role: 'admin' }),
		).rejects.toThrow('log down');
		expect(await operators.roleOf(bob)).toBeNull();
	});

	it('refuses a role that does not exist', async () => {
		const { operators, owner } = await setup();
		const { account: ada, operator } = await owner();
		await expect(
			operators.changeRole(ada, operator.id, 'root' as 'owner'),
		).rejects.toThrow('ROLE_INVALID');
	});

	it('refuses when the accounts port does not answer in time', async () => {
		const { operators, register } = await setup({
			accountsTimeoutMs: 20,
			accounts: {
				active: () => new Promise<never>(() => {}),
				findByEmail: async (email) => account(email.split('@')[0] as string),
			},
		});
		register('ada');
		await expect(
			operators.grant({ email: 'ada@example.com', role: 'owner' }),
		).rejects.toThrow('ACCOUNTS_TIMEOUT');
		expect(await operators.list()).toEqual([]);
	});
});
