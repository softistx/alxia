import { describe, expect, it } from 'bun:test';
import { setupMongo } from '../../test/mongo';
import { account } from '../../test/ports';

describe('collections', () => {
	it('allows one operator per account', async () => {
		const { operators, db } = setupMongo();
		await operators.prepare();
		const { issuer, subject } = account('ada');
		const row = () => ({
			issuer,
			subject,
			email: 'ada@example.com',
			name: null,
			role: 'viewer',
			createdAt: new Date(),
			updatedAt: new Date(),
		});
		await db.collection('_operators').insertOne(row());
		await expect(db.collection('_operators').insertOne(row())).rejects.toThrow(
			'E11000',
		);
	});

	it('allows one invitation per address', async () => {
		const { operators, db } = setupMongo();
		await operators.prepare();
		const indexes = await db.collection('_operatorInvitations').indexes();
		expect(
			indexes.find((index) => index.name === '_operatorInvitations_email'),
		).toMatchObject({ unique: true });
	});

	it('serves a list filter of the log from its index', async () => {
		const { db, log } = setupMongo();
		await log.prepare();
		const at = new Date();
		await db.collection('_platformLog').insertMany(
			Array.from({ length: 500 }, (_, i) => ({
				actor: `iss#${i % 100}`,
				action: 'tenant.create',
				target: { type: 'tenant', id: `t${i}` },
				tenantId: `t${i}`,
				role: null,
				at: new Date(at.getTime() - i * 1000),
			})),
		);
		// The query the store sends, read back from the profiler, then explained.
		await db.command({ profile: 2 });
		await log.page({ actor: ['iss#2', 'iss#1'] });
		await db.command({ profile: 0 });
		const sent = await db
			.collection('system.profile')
			.findOne({ 'command.find': '_platformLog' });
		const { find, filter, sort, limit } = sent?.['command'] ?? {};
		const { queryPlanner } = await db.command({
			explain: { find, filter, sort, limit },
		});
		expect(JSON.stringify(queryPlanner.winningPlan)).toContain(
			'"indexName":"_platformLog_actor"',
		);
	});

	it('words a cursor of other filters as the troubleshooting page does', async () => {
		const { log } = setupMongo();
		for (const id of ['t1', 't2']) {
			await log.record({
				actor: 'iss#ada',
				action: 'tenant.create',
				target: { type: 'tenant', id },
			});
		}
		const { nextCursor } = await log.page({ limit: 1 });
		await expect(
			log.page({ actor: 'iss#ada', after: nextCursor }),
		).rejects.toThrow(
			'Invalid cursor in paginateByCursor on "_platformLog": it was written for another scope',
		);
	});

	it('expires ended invitations after 30 days', async () => {
		const { db, operators } = setupMongo();
		await operators.prepare();
		const indexes = await db.collection('_operatorInvitations').indexes();
		expect(indexes.find((index) => index.key['endedAt'] === 1)).toMatchObject({
			expireAfterSeconds: 30 * 24 * 60 * 60,
		});
	});
});
