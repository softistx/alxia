import { describe, expect, it } from 'bun:test';
import { stores } from '../../test/harness';
import { requireRoom } from './room';

describe.each(stores)('requireRoom on $name', ({ setup }) => {
	it('lets only a live pending invitation keep its place', async () => {
		const { options, operators, owner, transaction } = await setup({
			maxPending: 1,
		});
		const { account: ada } = await owner();
		await operators.invite(ada, { email: 'bob@example.com', role: 'viewer' });
		const later = new Date(options.clock().getTime() + 1000);
		const past = options.clock();
		await transaction(async (context, tx) => {
			await requireRoom(context, { status: 'pending', expiresAt: later }, tx);
			for (const replaced of [
				undefined,
				{ status: 'pending' as const, expiresAt: past },
				{ status: 'revoked' as const, expiresAt: later },
			]) {
				await expect(requireRoom(context, replaced, tx)).rejects.toThrow(
					'PENDING_INVITATIONS_LIMIT',
				);
			}
		});
	});
});
