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
		const cursor = db
			.collection('_platformLog')
			.find({ actor: { $in: ['iss#ada', 'iss#bob'] } })
			.sort({ at: -1, _id: -1 });
		const { queryPlanner } = await cursor.explain();
		const plan = JSON.stringify(queryPlanner.winningPlan);
		expect(plan).toContain('IXSCAN');
		expect(plan).not.toContain('COLLSCAN');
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
