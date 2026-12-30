/** A Redis that takes the command and never answers: no server needed. */

import { describe, expect, test } from 'bun:test';
import type { RedisClient } from 'bun';
import { redisDpopReplayStore } from './dpop-replay-store';

const stalled = {
	send: () => new Promise<never>(() => {}),
} as unknown as RedisClient;

describe('redisDpopReplayStore with a Redis that never answers', () => {
	test('claim rejects past timeoutMs', async () => {
		const store = redisDpopReplayStore(stalled, {
			name: 'dpop',
			timeoutMs: 30,
		});
		await expect(store.claim('k', 60_000)).rejects.toThrow(
			'redisDpopReplayStore: Redis did not answer within 30ms',
		);
	});

	test('claim rejects past one second by default', async () => {
		const store = redisDpopReplayStore(stalled, { name: 'dpop' });
		const before = performance.now();
		await expect(store.claim('k', 60_000)).rejects.toThrow('within 1000ms');
		expect(performance.now() - before).toBeGreaterThanOrEqual(990);
	}, 3000);

	test('a timeoutMs that is not a positive number is refused', () => {
		for (const timeoutMs of [
			0,
			-1,
			Number.NaN,
			Number.POSITIVE_INFINITY,
			2 ** 31,
		]) {
			expect(() =>
				redisDpopReplayStore(stalled, { name: 'dpop', timeoutMs }),
			).toThrow(TypeError);
		}
	});
});
