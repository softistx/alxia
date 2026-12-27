import { describe, expect, it } from 'bun:test';
import { setup } from '../../test/harness';
import { createStore, LOCK_ID } from './store';

describe('createStore', () => {
	it('keeps one lock document however often it is prepared', async () => {
		const { db } = setup();
		const store = createStore(db);
		await store.prepare();
		await store.lock.updateOne({ _id: LOCK_ID }, { $inc: { turn: 1 } });
		await store.prepare();
		expect(await store.lock.find().toArray()).toEqual([
			{ _id: LOCK_ID, turn: 1 },
		]);
	});
});
