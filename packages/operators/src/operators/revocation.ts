import type { ClientSession } from 'mongodb';
import type { AccountKey } from '../account';
import type { Context } from '../context';

/** Remembers when `account` stopped being an operator. Call it under the lock. */
export async function recordRevocation(
	context: Context,
	{ issuer, subject }: AccountKey,
	revokedTurn: number,
	session: ClientSession,
): Promise<void> {
	const revocations = context.store.revocations.withSession(session);
	const revokedAt = context.clock();
	const previous = await revocations.findFirst({ issuer, subject });
	if (previous === undefined) {
		await revocations.create({
			issuer,
			subject,
			revokedAt,
			revokedTurn,
		});
	} else {
		await revocations.update(previous._id, { revokedAt, revokedTurn });
	}
}

/**
 * Whether `account` was revoked after the send of turn `sentTurn`: that
 * invitation is void for it. Lock turns order the two; clocks of two servers
 * would not.
 */
export async function revokedSince(
	context: Context,
	{ issuer, subject }: AccountKey,
	sentTurn: number,
	session: ClientSession,
): Promise<boolean> {
	const found = await context.store.revocations
		.withSession(session)
		.findFirst({ issuer, subject });
	return found !== undefined && sentTurn <= found.revokedTurn;
}
