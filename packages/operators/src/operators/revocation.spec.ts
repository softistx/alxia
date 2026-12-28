import { describe, expect, it } from 'bun:test';
import { stores } from '../../test/harness';
import { recordRevocation, revokedSince } from './revocation';

describe.each(stores)('revocations on $name', ({ setup }) => {
	it('voids what was sent up to the last one, by lock turn', async () => {
		const { transaction } = await setup();
		const bob = { issuer: 'https://id.example', subject: 'bob' };
		await transaction(async (context, tx) => {
			expect(await revokedSince(context, bob, 1, tx)).toBe(false);
			await recordRevocation(context, bob, 2, tx);
			expect(await revokedSince(context, bob, 1, tx)).toBe(true);
			expect(await revokedSince(context, bob, 2, tx)).toBe(true);
			expect(await revokedSince(context, bob, 3, tx)).toBe(false);
			await recordRevocation(context, bob, 4, tx);
			expect(await revokedSince(context, bob, 3, tx)).toBe(true);
		});
	});
});
