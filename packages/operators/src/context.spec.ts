import { describe, expect, it } from 'bun:test';
import { stores } from '../test/harness';

describe.each(stores)('createContext on $name', ({ setup }) => {
	it('has the documented limits unless told otherwise', async () => {
		const { limits } = await setup();
		expect(limits()).toMatchObject({
			invitationTtlMs: 7 * 24 * 60 * 60 * 1000,
			cooldownMs: 60_000,
			maxPending: 500,
		});
		expect(limits({ maxPending: 2 }).maxPending).toBe(2);
	});
});
