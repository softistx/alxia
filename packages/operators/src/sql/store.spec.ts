import { describe, expect, it } from 'bun:test';
import { createDb } from '@softistx/sql';
import { POOL, setupSql } from '../../test/sql';
import { ENDED_INVITATION_SECONDS } from '../invitations/invitation';
import { createOperators } from './create-operators';
import { platformOperators } from './tables';

describe('the PostgreSQL store', () => {
	it('runs more writes at once than the pool holds, when the accounts read it too', async () => {
		const { db, create, owner, options } = await setupSql();
		const { account: ada } = await owner();
		const instance = create({
			accounts: {
				active: async () => (await db.query('select 1 as one')).length === 1,
				findByEmail: options.accounts.findByEmail,
			},
		});
		const emails = Array.from(
			{ length: POOL * 3 },
			(_, i) => `p${i}@example.com`,
		);
		await Promise.all(
			emails.map((email) => instance.invite(ada, { email, role: 'viewer' })),
		);
		expect(await instance.pending()).toHaveLength(emails.length);
	});

	it('answers an id that is not a uuid as one it does not have', async () => {
		const { operators, owner } = await setupSql();
		const { account: ada } = await owner();
		for (const id of ['nope', '0123456789abcdef01234567']) {
			await expect(operators.changeRole(ada, id, 'admin')).rejects.toThrow(
				'NOT_FOUND',
			);
			expect(await operators.revoke(ada, id)).toBe(false);
			expect(await operators.revokeInvitation(ada, id)).toBe(false);
			await expect(operators.resend(ada, id)).rejects.toThrow('NOT_FOUND');
		}
	});

	it('names the table its schema lacks', async () => {
		const { url, options } = await setupSql();
		const db = createDb({ url, schema: { platformOperators }, max: 1 });
		try {
			await expect(
				createOperators({ ...options, db }).prepare(),
			).rejects.toThrow(
				'alxia-operators: the table platformOperatorInvitations is not in the schema of the db',
			);
		} finally {
			await db.close();
		}
	});

	it('purges the invitations ended too long ago when it makes one', async () => {
		const { operators, owner, advance, storedInvitations } = await setupSql();
		const { account: ada } = await owner();
		const old = await operators.invite(ada, {
			email: 'old@example.com',
			role: 'viewer',
		});
		await operators.revokeInvitation(ada, old.id);
		advance(ENDED_INVITATION_SECONDS * 1000 - 1000);
		await operators.invite(ada, { email: 'b@example.com', role: 'viewer' });
		expect(await storedInvitations()).toHaveLength(2);
		advance(2000);
		await operators.invite(ada, { email: 'c@example.com', role: 'viewer' });
		expect(
			(await storedInvitations()).filter((row) => row.endedAt !== null),
		).toEqual([]);
		expect(await storedInvitations()).toHaveLength(2);
	});
});
