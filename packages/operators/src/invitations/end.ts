import type { AccountKey } from '../account';
import type { Context } from '../context';
import type { InvitationRecord } from '../store/port';

/** Logs that `invitation` can no longer be accepted, in the transaction that ends it. */
export function recordRevoked<Tx>(
	context: Context<Tx>,
	invitationId: string,
	actor: string,
	tx: Tx,
): Promise<void> {
	return context.record(
		{
			actor,
			action: 'operator.revokeInvitation',
			target: { type: 'operatorInvitation', id: invitationId },
		},
		tx,
	);
}

/** Revokes each of these pending invitations, one log entry each. Call it under the lock. */
export async function revokePending<Tx>(
	context: Context<Tx>,
	found: InvitationRecord[],
	actor: string,
	tx: Tx,
): Promise<void> {
	// One at a time: a transaction takes no parallel operations.
	for (const invitation of found) {
		await context.store.endInvitation(
			invitation.id,
			'revoked',
			context.clock(),
			tx,
		);
		await recordRevoked(context, invitation.id, actor, tx);
	}
}

/** Revokes the pending invitations `inviter` sent. Call it under the lock. */
export async function revokeSentBy<Tx>(
	context: Context<Tx>,
	inviter: AccountKey,
	actor: string,
	tx: Tx,
): Promise<void> {
	const sent = await context.store.pendingSentBy(inviter, tx);
	await revokePending(context, sent, actor, tx);
}
