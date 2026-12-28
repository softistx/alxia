import { describe, expect, it } from 'bun:test';
import { account, stores } from '../../test/harness';

describe.each(stores)('the last owner on $name', ({ setup }) => {
	it('cannot be demoted or revoked', async () => {
		const { operators, owner } = await setup();
		const { account: ada, operator } = await owner();
		await expect(
			operators.changeRole(ada, operator.id, 'admin'),
		).rejects.toThrow('LAST_OWNER');
		await expect(operators.revoke(ada, operator.id)).rejects.toThrow(
			'LAST_OWNER',
		);
		expect(await operators.roleOf(ada)).toBe('owner');
	});

	it('is not replaced by an owner who cannot sign in', async () => {
		const { operators, owner, join, disabled } = await setup();
		const { account: ada, operator } = await owner();
		await join(ada, 'bob', 'owner');
		disabled.add('bob');
		await expect(
			operators.changeRole(ada, operator.id, 'admin'),
		).rejects.toThrow('LAST_OWNER');
	});

	// The acceptance case: two processes each demote one of the last two owners.
	for (const change of ['changeRole', 'revoke'] as const) {
		it(`stays when two ${change} calls run at once`, async () => {
			for (let round = 0; round < 5; round += 1) {
				const { operators, another, owner, join } = await setup();
				const ada = await owner();
				const bob = await join(ada.account, 'bob', 'owner');
				const other = another();
				const results = await Promise.allSettled([
					change === 'revoke'
						? operators.revoke(ada.account, bob.operator.id)
						: operators.changeRole(ada.account, bob.operator.id, 'viewer'),
					change === 'revoke'
						? other.revoke(bob.account, ada.operator.id)
						: other.changeRole(bob.account, ada.operator.id, 'viewer'),
				]);
				const left = (await operators.list()).filter(
					(one) => one.role === 'owner',
				);
				expect(left).toHaveLength(1);
				expect(
					results.filter((one) => one.status === 'fulfilled'),
				).toHaveLength(1);
			}
		});
	}

	it('stays when each of the last two owners demotes themself at once', async () => {
		const { operators, another, owner, join } = await setup();
		const ada = await owner();
		const bob = await join(ada.account, 'bob', 'owner');
		const results = await Promise.allSettled([
			operators.changeRole(ada.account, ada.operator.id, 'admin'),
			another().changeRole(bob.account, bob.operator.id, 'admin'),
		]);
		expect(
			results.flatMap((one) =>
				one.status === 'rejected' ? [one.reason.code] : [],
			),
		).toEqual(['LAST_OWNER']);
	});

	/** Ada demotes herself; bob and cy are the other owners. */
	async function demotion(bob: 'hang' | 'no', cy: 'hang' | 'yes') {
		const answers = new Map<string, string>();
		const context = await setup({
			accountsTimeoutMs: 100,
			accounts: {
				active: ({ subject }) => {
					const answer = answers.get(subject) ?? 'yes';
					return answer === 'hang'
						? new Promise<never>(() => {})
						: Promise.resolve(answer === 'yes');
				},
				findByEmail: async (email) => account(email.split('@')[0] as string),
			},
		});
		const ada = await context.owner();
		await context.owner('bob');
		await context.owner('cy');
		answers.set('bob', bob).set('cy', cy);
		return context.operators.changeRole(ada.account, ada.operator.id, 'admin');
	}

	it('is replaced when one owner answers yes and another not at all', async () => {
		expect(await demotion('hang', 'yes')).toMatchObject({ role: 'admin' });
	});

	it('is not decided when no owner answers yes and one not at all', async () => {
		await expect(demotion('no', 'hang')).rejects.toThrow('ACCOUNTS_TIMEOUT');
	});
});
