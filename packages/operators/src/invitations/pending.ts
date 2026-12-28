import type { Context } from '../context';
import { type Invitation, toInvitation } from './invitation';

/** The pending invitations, expired ones included, oldest first. */
export async function pendingInvitations<Tx>(
	context: Context<Tx>,
): Promise<Invitation[]> {
	await context.ready();
	const found = await context.store.pendingInvitations();
	return found.map(toInvitation);
}
