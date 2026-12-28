import type { AccountKey } from '../account';
import type { Context } from '../context';

/** Remembers when `account` stopped being an operator. Call it under the lock. */
export async function recordRevocation<Tx>(
	context: Context<Tx>,
	account: AccountKey,
	revokedTurn: number,
	tx: Tx,
): Promise<void> {
	await context.store.rememberRevocation(
		account,
		context.clock(),
		revokedTurn,
		tx,
	);
}

/**
 * Whether `account` was revoked after the send of turn `sentTurn`: that
 * invitation is void for it. Lock turns order the two; clocks of two servers
 * would not.
 */
export async function revokedSince<Tx>(
	context: Context<Tx>,
	account: AccountKey,
	sentTurn: number,
	tx: Tx,
): Promise<boolean> {
	const revokedTurn = await context.store.revokedTurn(account, tx);
	return revokedTurn !== null && sentTurn <= revokedTurn;
}
