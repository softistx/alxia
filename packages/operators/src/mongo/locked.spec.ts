import { describe, expect, it } from 'bun:test';
import { client, setupMongo } from '../../test/mongo';
import { createHandles } from './handles';
import { createLocked } from './locked';

describe('createLocked', () => {
	it('runs concurrent work one at a time, across two instances', async () => {
		const { db } = setupMongo();
		const store = createHandles(db);
		await store.prepare();
		const counter = db.collection<{ _id: string; n: number }>('counter');
		await counter.insertOne({ _id: 'c', n: 0 });
		const increment = createLocked(client, store.lock);
		const other = createLocked(client, store.lock);
		// Read then write: without the lock, increments would be lost.
		await Promise.all(
			Array.from({ length: 6 }, (_, i) =>
				(i % 2 ? increment : other)(async (session) => {
					const found = await counter.findOne({ _id: 'c' }, { session });
					await counter.updateOne(
						{ _id: 'c' },
						{ $set: { n: (found?.n ?? 0) + 1 } },
						{ session },
					);
				}),
			),
		);
		expect((await counter.findOne({ _id: 'c' }))?.n).toBe(6);
	});

	it('refuses to run without the lock document', async () => {
		const { db } = setupMongo();
		const locked = createLocked(client, createHandles(db).lock);
		await expect(locked(async () => 1)).rejects.toThrow(
			'lock document is missing',
		);
	});

	it('gives each committed work a higher turn', async () => {
		const { db } = setupMongo();
		const store = createHandles(db);
		await store.prepare();
		const locked = createLocked(client, store.lock);
		const take = () => locked(async (_session, turn) => turn);
		const turns = await Promise.all([take(), take(), take()]);
		expect(turns.sort((a, b) => a - b)).toEqual([1, 2, 3]);
	});
});
