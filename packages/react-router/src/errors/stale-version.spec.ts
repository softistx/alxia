import { describe, expect, test } from 'bun:test';
import { refusal } from '../../test/errors/refusal';
import { isStaleVersion } from './index';

describe('isStaleVersion', () => {
	test('a 409 whose code ends with .errors.stale-version', () => {
		expect(
			isStaleVersion(
				refusal('orders.errors.stale-version', 'Out of date', {}, 409),
			),
		).toBe(true);
	});

	test('a 409 with another code', () => {
		expect(
			isStaleVersion(refusal('orders.errors.conflict', 'Conflict', {}, 409)),
		).toBe(false);
	});

	test('a 409 with no code', () => {
		expect(isStaleVersion(refusal(undefined, 'Conflict', {}, 409))).toBe(false);
	});

	test('a 404 with the suffix', () => {
		expect(
			isStaleVersion(
				refusal('orders.errors.stale-version', 'Out of date', {}, 404),
			),
		).toBe(false);
	});

	test.each([
		[null],
		[undefined],
		['orders.errors.stale-version'],
		[{ status: 409, code: 'orders.errors.stale-version' }],
		[new Error('stale')],
	])('a non-refusal value %p', (value) => {
		expect(isStaleVersion(value)).toBe(false);
	});
});
