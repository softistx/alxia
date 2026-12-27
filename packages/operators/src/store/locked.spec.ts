import { describe, expect, it } from 'bun:test';
import { client, setup } from '../../test/harness';
import { createLocked } from './locked';
import { createStore } from './store';

describe('createLocked', () => {
	it('runs concurrent work one at a time, across two instances', async () => {
		const { db } = setup();
		const store = createStore(db);
		await store.prepare();
		const counter = db.collection<{ _id: string; n: number }>('counter');
		await counter.insertOne({ _id: 'c', n: 0 });
		const ready = async () => {};
		const increment = createLocked(client, store.lock, ready);
		const other = createLocked(client, store.lock, ready);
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
		const { db } = setup();
		const locked = createLocked(client, createStore(db).lock, async () => {});
		await expect(locked(async () => 1)).rejects.toThrow(
			'lock document is missing',
		);
	});

	it('gives each committed work a higher turn', async () => {
		const { db } = setup();
		const store = createStore(db);
		await store.prepare();
		const locked = createLocked(client, store.lock, async () => {});
		const take = () => locked(async (_session, turn) => turn);
		const turns = await Promise.all([take(), take(), take()]);
		expect(turns.sort((a, b) => a - b)).toEqual([1, 2, 3]);
	});
});
