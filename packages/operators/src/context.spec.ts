import { describe, expect, it } from 'bun:test';
import { setup } from '../test/harness';
import { createContext } from './context';

describe('createContext', () => {
	it('has the documented limits unless told otherwise', () => {
		const { options } = setup();
		expect(createContext(options)).toMatchObject({
			invitationTtlMs: 7 * 24 * 60 * 60 * 1000,
			cooldownMs: 60_000,
			maxPending: 500,
		});
		expect(createContext({ ...options, maxPending: 2 }).maxPending).toBe(2);
	});
});
