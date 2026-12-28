import type { SqlDb } from './db';
import { requireTables } from './require-tables';
import {
	platformOperatorInvitations,
	platformOperatorLock,
	platformOperatorRevocations,
	platformOperators,
} from './tables';

export const LOCK_ID = 'writes';

/** Checks the schema and writes the lock row. It creates no table. */
export async function prepareStore(db: SqlDb): Promise<void> {
	requireTables(db, {
		platformOperators,
		platformOperatorInvitations,
		platformOperatorRevocations,
		platformOperatorLock,
	});
	const invitations = platformOperatorInvitations;
	const revocations = platformOperatorRevocations;
	// A lock row written again starts above every turn already stored.
	const [top] = await db.sql<{ turn: number }>`
		select greatest(
			coalesce((select max(${invitations.sentTurn}) from ${invitations}), 0),
			coalesce((select max(${revocations.revokedTurn}) from ${revocations}), 0)
		) as "turn"`;
	await db
		.insert(platformOperatorLock)
		.values({ id: LOCK_ID, turn: top?.turn ?? 0 })
		.onConflictDoNothing([platformOperatorLock.id]);
}
