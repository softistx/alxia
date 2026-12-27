import { describe, expect, it } from 'bun:test';
import { retryAfterSeconds } from './invitation';

describe('retryAfterSeconds', () => {
	it('counts the whole seconds left, then none', () => {
		const sentAt = new Date(0);
		expect(retryAfterSeconds(sentAt, 60_000, new Date(500))).toBe(60);
		expect(retryAfterSeconds(sentAt, 60_000, new Date(60_000))).toBe(0);
		expect(retryAfterSeconds(sentAt, 60_000, new Date(90_000))).toBe(0);
	});
});
