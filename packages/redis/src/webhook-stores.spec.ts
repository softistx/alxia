import { describe, expect, test } from 'bun:test';
import { useRedis } from '../test/server';
import {
	redisWebhookDedupeStore,
	redisWebhookStatusOrderStore,
} from './webhook-stores';

const db = useRedis();

describe('redisWebhookDedupeStore', () => {
	test('one owner per id across stores sharing the Redis, then done', async () => {
		const one = redisWebhookDedupeStore(db.client, { name: 'wh' });
		const two = redisWebhookDedupeStore(db.client, { name: 'wh' });
		const first = await one.claim('a', 60_000);
		expect(first.status).toBe('new');
		expect((await two.claim('a', 60_000)).status).toBe('processing');
		if (first.status !== 'new') throw new Error('claim');
		await one.complete('a', first.token, 60_000);
		expect((await two.claim('a', 60_000)).status).toBe('done');
	});

	test('release frees the claim for the retry', async () => {
		const store = redisWebhookDedupeStore(db.client, { name: 'wh' });
		const first = await store.claim('b', 60_000);
		if (first.status !== 'new') throw new Error('claim');
		await store.release('b', first.token);
		expect((await store.claim('b', 60_000)).status).toBe('new');
	});

	test('a late owner cannot release or complete the call that took over', async () => {
		const store = redisWebhookDedupeStore(db.client, { name: 'wh' });
		const old = await store.claim('c', 50);
		await Bun.sleep(80);
		const fresh = await store.claim('c', 60_000);
		if (old.status !== 'new' || fresh.status !== 'new') {
			throw new Error('claim');
		}
		await store.release('c', old.token);
		await store.complete('c', old.token, 60_000);
		expect((await store.claim('c', 60_000)).status).toBe('processing');
		await store.complete('c', fresh.token, 60_000);
		expect((await store.claim('c', 60_000)).status).toBe('done');
	});

	test('keeps names apart', async () => {
		const a = redisWebhookDedupeStore(db.client, { name: 'a' });
		const b = redisWebhookDedupeStore(db.client, { name: 'b' });
		expect((await a.claim('k', 60_000)).status).toBe('new');
		expect((await b.claim('k', 60_000)).status).toBe('new');
	});
});

describe('redisWebhookStatusOrderStore', () => {
	test('keeps the later instant only', async () => {
		const store = redisWebhookStatusOrderStore(db.client, { name: 'order' });
		expect(await store.lastAt('sub')).toBeUndefined();
		await store.setAt('sub', new Date('2026-12-01T10:05:00Z'));
		await store.setAt('sub', new Date('2026-12-01T10:00:00Z'));
		expect((await store.lastAt('sub'))?.toISOString()).toBe(
			'2026-12-01T10:05:00.000Z',
		);
		await store.setAt('sub', new Date('2026-12-01T10:09:00Z'));
		expect((await store.lastAt('sub'))?.toISOString()).toBe(
			'2026-12-01T10:09:00.000Z',
		);
	});

	test('a deletion marker, the latest instant a Date holds, outranks every later status instant', async () => {
		const store = redisWebhookStatusOrderStore(db.client, { name: 'order' });
		const deleted = new Date(8.64e15);
		await store.setAt('gone', new Date('2026-12-01T10:00:00Z'));
		await store.setAt('gone', deleted);
		await store.setAt('gone', new Date('2999-01-01T00:00:00Z'));
		expect((await store.lastAt('gone'))?.getTime()).toBe(deleted.getTime());
	});
});
