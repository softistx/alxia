import type { Context } from '../context';
import { type Invitation, toInvitation } from './invitation';

/** The pending invitations, expired ones included, oldest first. */
export async function pendingInvitations(
	context: Context,
): Promise<Invitation[]> {
	await context.ready();
	const found = await context.store.invitations.findMany({
		filter: { status: 'pending' },
		sort: { createdAt: 1 },
	});
	return found.map(toInvitation);
}
