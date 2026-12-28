import { describe, expect, it } from 'bun:test';
import { client, setup } from '../../test/harness';
import { createMongoContext } from '../mongo/create-operators';
import { recordRevocation, revokedSince } from './revocation';

describe('revocations', () => {
	it('voids what was sent up to the last one, by lock turn', async () => {
		const { options } = setup();
		const context = createMongoContext(options);
		await context.ready();
		const bob = { issuer: 'https://id.example', subject: 'bob' };
		await client.withSession(async (session) => {
			expect(await revokedSince(context, bob, 1, session)).toBe(false);
			await recordRevocation(context, bob, 2, session);
			expect(await revokedSince(context, bob, 1, session)).toBe(true);
			expect(await revokedSince(context, bob, 2, session)).toBe(true);
			expect(await revokedSince(context, bob, 3, session)).toBe(false);
			await recordRevocation(context, bob, 4, session);
			expect(await revokedSince(context, bob, 3, session)).toBe(true);
		});
	});
});
