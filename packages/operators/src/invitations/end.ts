import type { ReadDocumentOf } from '@softistx/mongo';
import type { ClientSession } from 'mongodb';
import type { invitationsCollection } from '../collections';
import type { Context } from '../context';

/** Logs that `invitation` can no longer be accepted, in the transaction that ends it. */
export function recordRevoked(
	context: Context,
	invitationId: string,
	actor: string,
	session: ClientSession,
): Promise<void> {
	return context.audit.record(
		{
			actor,
			action: 'operator.revokeInvitation',
			target: { type: 'operatorInvitation', id: invitationId },
		},
		{ session },
	);
}

/** Revokes each of these pending invitations, one log entry each. Call it under the lock. */
export async function revokePending(
	context: Context,
	found: ReadDocumentOf<typeof invitationsCollection>[],
	actor: string,
	session: ClientSession,
): Promise<void> {
	const invitations = context.store.invitations.withSession(session);
	// One at a time: a session takes no parallel operations.
	for (const invitation of found) {
		await invitations.update(invitation._id, {
			status: 'revoked',
			endedAt: context.clock(),
		});
		await recordRevoked(context, invitation.id, actor, session);
	}
}
