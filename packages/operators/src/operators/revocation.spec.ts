import { describe, expect, it } from 'bun:test';
import { client, setup } from '../../test/harness';
import { createContext } from '../context';
import { recordRevocation, revokedSince } from './revocation';

describe('revocations', () => {
	it('voids what was sent up to the last one', async () => {
		const { options, advance } = setup();
		const context = createContext(options);
		await context.ready();
		const bob = { issuer: 'https://id.example', subject: 'bob' };
		const first = options.clock();
		await client.withSession(async (session) => {
			expect(await revokedSince(context, bob, first, session)).toBe(false);
			await recordRevocation(context, bob, session);
			expect(await revokedSince(context, bob, first, session)).toBe(true);
			advance(1000);
			const later = options.clock();
			expect(await revokedSince(context, bob, later, session)).toBe(false);
			await recordRevocation(context, bob, session);
			expect(await revokedSince(context, bob, later, session)).toBe(true);
		});
	});
});
