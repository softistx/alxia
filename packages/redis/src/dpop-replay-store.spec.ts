import { describe, expect, test } from 'bun:test';
import { useRedis } from '../test/server';
import { redisDpopReplayStore } from './dpop-replay-store';

const db = useRedis();

describe('redisDpopReplayStore', () => {
	test('claims a key once, across stores sharing the Redis', async () => {
		const one = redisDpopReplayStore(db.client, { name: 'dpop' });
		const two = redisDpopReplayStore(db.client, { name: 'dpop' });
		expect(await one.claim('jkt:jti-1', 60_000)).toBe(true);
		expect(await two.claim('jkt:jti-1', 60_000)).toBe(false);
		expect(await two.claim('jkt:jti-2', 60_000)).toBe(true);
	});

	test('keeps names apart, and forgets a key after its ttl', async () => {
		const a = redisDpopReplayStore(db.client, { name: 'a' });
		const b = redisDpopReplayStore(db.client, { name: 'b' });
		expect(await a.claim('k', 50)).toBe(true);
		expect(await b.claim('k', 50)).toBe(true);
		await Bun.sleep(80);
		expect(await a.claim('k', 50)).toBe(true);
	});
});
