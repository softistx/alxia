import { describe, expect, test } from 'bun:test';
import { dayIn, startOfDayIn } from './days';

describe('dayIn', () => {
	test('reads the day in a zone ahead of UTC', () => {
		const now = new Date('2026-03-01T12:00:00Z');
		expect(dayIn('UTC', now)).toBe('2026-03-01');
		expect(dayIn('Pacific/Auckland', now)).toBe('2026-03-02');
	});

	test('reads the day in a zone behind UTC', () => {
		const now = new Date('2026-03-01T03:00:00Z');
		expect(dayIn('America/Los_Angeles', now)).toBe('2026-02-28');
		expect(dayIn('UTC', now)).toBe('2026-03-01');
	});

	test('switches day at local midnight', () => {
		expect(dayIn('America/New_York', new Date('2026-06-01T03:59:59Z'))).toBe(
			'2026-05-31',
		);
		expect(dayIn('America/New_York', new Date('2026-06-01T04:00:00Z'))).toBe(
			'2026-06-01',
		);
	});

	test('rejects an unknown zone', () => {
		expect(() => dayIn('Not/AZone', new Date())).toThrow(RangeError);
	});
});

describe('startOfDayIn', () => {
	test('is local midnight in zones ahead of and behind UTC', () => {
		const now = new Date('2026-03-01T12:00:00Z');
		expect(startOfDayIn('UTC', now).toISOString()).toBe(
			'2026-03-01T00:00:00.000Z',
		);
		expect(startOfDayIn('Pacific/Auckland', now).toISOString()).toBe(
			'2026-03-01T11:00:00.000Z',
		);
		expect(startOfDayIn('America/Los_Angeles', now).toISOString()).toBe(
			'2026-03-01T08:00:00.000Z',
		);
	});

	test('handles a half-hour offset', () => {
		const now = new Date('2026-03-01T12:00:00Z');
		expect(startOfDayIn('Asia/Kolkata', now).toISOString()).toBe(
			'2026-02-28T18:30:00.000Z',
		);
	});

	test('spring forward: the offset at midnight is the old one', () => {
		// New York, 2026-03-08: clocks jump at 02:00, midnight is still EST.
		const evening = new Date('2026-03-08T20:00:00Z');
		expect(startOfDayIn('America/New_York', evening).toISOString()).toBe(
			'2026-03-08T05:00:00.000Z',
		);
	});

	test('fall back: the offset at midnight is the old one', () => {
		// New York, 2026-11-01: clocks fall at 02:00, midnight is still EDT.
		const evening = new Date('2026-11-01T20:00:00Z');
		expect(startOfDayIn('America/New_York', evening).toISOString()).toBe(
			'2026-11-01T04:00:00.000Z',
		);
	});

	test('southern hemisphere transitions', () => {
		// Sydney, 2026-10-04: DST starts at 02:00 (AEST +10 -> AEDT +11).
		const afternoon = new Date('2026-10-04T05:00:00Z');
		expect(startOfDayIn('Australia/Sydney', afternoon).toISOString()).toBe(
			'2026-10-03T14:00:00.000Z',
		);
	});

	test('a day that began before `now` and `now` itself agree', () => {
		const now = new Date('2026-03-08T07:30:00Z');
		const start = startOfDayIn('America/New_York', now);
		expect(dayIn('America/New_York', start)).toBe(
			dayIn('America/New_York', now),
		);
		expect(start.getTime()).toBeLessThanOrEqual(now.getTime());
	});
});
