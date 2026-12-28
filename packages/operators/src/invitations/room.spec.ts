import { describe, expect, it } from 'bun:test';
import { client, setup } from '../../test/harness';
import { createMongoContext } from '../mongo/create-operators';
import { requireRoom } from './room';

describe('requireRoom', () => {
	it('lets only a live pending invitation keep its place', async () => {
		const { options, operators, owner } = setup({ maxPending: 1 });
		const { account: ada } = await owner();
		await operators.invite(ada, { email: 'bob@example.com', role: 'viewer' });
		const context = createMongoContext(options);
		const later = new Date(options.clock().getTime() + 1000);
		const past = options.clock();
		await client.withSession(async (session) => {
			await requireRoom(
				context,
				{ status: 'pending', expiresAt: later },
				session,
			);
			for (const replaced of [
				undefined,
				{ status: 'pending' as const, expiresAt: past },
				{ status: 'revoked' as const, expiresAt: later },
			]) {
				await expect(requireRoom(context, replaced, session)).rejects.toThrow(
					'PENDING_INVITATIONS_LIMIT',
				);
			}
		});
	});
});
