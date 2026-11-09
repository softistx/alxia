import { describe, expect, test } from 'bun:test';
import { BACKOFF_MAX_MS, BACKOFF_MIN_MS, backoffDelay } from './backoff';

describe('backoffDelay', () => {
	test('starts at the minimum and doubles', () => {
		expect(backoffDelay(0, 1)).toBe(BACKOFF_MIN_MS);
		expect(backoffDelay(1, 1)).toBe(2000);
		expect(backoffDelay(3, 1)).toBe(8000);
	});

	test('stops growing at the maximum, far attempts included', () => {
		expect(backoffDelay(10, 1)).toBe(BACKOFF_MAX_MS);
		expect(backoffDelay(5000, 1)).toBe(BACKOFF_MAX_MS);
	});

	test('spreads the wait over the upper half of its base', () => {
		expect(backoffDelay(2, 0)).toBe(2000);
		expect(backoffDelay(2, 0.5)).toBe(3000);
		expect(backoffDelay(2, 1)).toBe(4000);
	});
});
