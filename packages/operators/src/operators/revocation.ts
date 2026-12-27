import type { ClientSession } from 'mongodb';
import type { AccountKey } from '../account';
import type { Context } from '../context';

/** Remembers when `account` stopped being an operator. Call it under the lock. */
export async function recordRevocation(
	context: Context,
	{ issuer, subject }: AccountKey,
	session: ClientSession,
): Promise<void> {
	const revocations = context.store.revocations.withSession(session);
	const revokedAt = context.clock();
	const previous = await revocations.findFirst({ issuer, subject });
	if (previous === undefined) {
		await revocations.create({ issuer, subject, revokedAt });
	} else {
		await revocations.update(previous._id, { revokedAt });
	}
}

/** Whether `account` was revoked at or after `sentAt`: that invitation is void for it. */
export async function revokedSince(
	context: Context,
	{ issuer, subject }: AccountKey,
	sentAt: Date,
	session: ClientSession,
): Promise<boolean> {
	const found = await context.store.revocations
		.withSession(session)
		.findFirst({ issuer, subject });
	return found !== undefined && sentAt.getTime() <= found.revokedAt.getTime();
}
