import { describe, expect, it } from 'bun:test';
import { setupMongo } from '../../test/mongo';
import { createHandles, LOCK_ID } from './handles';

describe('createHandles', () => {
	it('keeps one lock document however often it is prepared', async () => {
		const { db } = setupMongo();
		const store = createHandles(db);
		await store.prepare();
		await store.lock.updateOne({ _id: LOCK_ID }, { $inc: { turn: 1 } });
		await store.prepare();
		expect(await store.lock.find().toArray()).toEqual([
			{ _id: LOCK_ID, turn: 1 },
		]);
	});

	it('writes a deleted lock document again above the stored turns', async () => {
		const { db } = setupMongo();
		const store = createHandles(db);
		await store.prepare();
		const bob = { issuer: 'https://id.example', subject: 'bob' };
		const at = new Date();
		await store.revocations.create({ ...bob, revokedAt: at, revokedTurn: 7 });
		await store.invitations.create({
			email: 'bob@example.com',
			role: 'viewer',
			tokenHash: 'hash',
			invitedBy: bob,
			status: 'pending',
			sentAt: at,
			sentTurn: 9,
			expiresAt: at,
			createdAt: at,
			endedAt: null,
		});
		await store.lock.deleteMany({});
		await store.prepare();
		expect(await store.lock.findOne({ _id: LOCK_ID })).toEqual({
			_id: LOCK_ID,
			turn: 9,
		});
	});
});
