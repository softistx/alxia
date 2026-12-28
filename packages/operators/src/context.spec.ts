import { describe, expect, it } from 'bun:test';
import { setup } from '../test/harness';
import { createMongoContext } from './mongo/create-operators';

describe('createContext', () => {
	it('has the documented limits unless told otherwise', () => {
		const { options } = setup();
		expect(createMongoContext(options)).toMatchObject({
			invitationTtlMs: 7 * 24 * 60 * 60 * 1000,
			cooldownMs: 60_000,
			maxPending: 500,
		});
		expect(createMongoContext({ ...options, maxPending: 2 }).maxPending).toBe(
			2,
		);
	});
});
