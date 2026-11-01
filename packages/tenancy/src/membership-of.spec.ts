import { describe, expect, test } from 'bun:test';
import { type Membership, membershipOf } from './index';

describe('membershipOf', () => {
	test('a plain synchronous function becomes a Membership', async () => {
		const membership: Membership<{ role: string }> = membershipOf(() => ({
			role: 'member',
		}));
		expect(await membership('o1', 'a1')).toEqual({ role: 'member' });
	});

	test('undefined means not a member, null and false are kept', async () => {
		const membership: Membership<string> = membershipOf((tenantId) =>
			tenantId === 'o1' ? 'admin' : tenantId === 'o2' ? false : undefined,
		);
		expect(await membership('o1', 'a')).toBe('admin');
		expect(await membership('o2', 'a')).toBe(false);
		expect(await membership('o3', 'a')).toBeNull();
	});

	test('an async function is awaited', async () => {
		const membership = membershipOf(async (_t, accountId) =>
			accountId === 'a1' ? true : undefined,
		);
		expect(await membership('o1', 'a1')).toBe(true);
		expect(await membership('o1', 'a2')).toBeNull();
	});

	test('a map is read by tenant id', async () => {
		const membership: Membership<string> = membershipOf({ o1: 'admin' });
		expect(await membership('o1', 'a')).toBe('admin');
		expect(await membership('o2', 'a')).toBeNull();
		expect(await membership('toString', 'a')).toBeNull();
	});

	test('the result is a Membership: it needs a Promise', () => {
		// @ts-expect-error a sync function is not a Membership by itself
		const bare: Membership<string> = () => 'admin';
		expect(typeof bare).toBe('function');
	});
});
