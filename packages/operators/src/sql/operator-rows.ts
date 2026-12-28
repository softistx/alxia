import { and, eq } from '@softistx/sql';
import type { Operator } from '../operators/operator';
import type { Store } from '../store/port';
import type { SqlDb, SqlTx } from './db';
import { isUuid } from './ids';
import {
	platformOperatorRevocations as revocations,
	platformOperators as t,
} from './tables';

type OperatorRows = Pick<
	Store<SqlTx>,
	| 'operatorOf'
	| 'operators'
	| 'operatorById'
	| 'operatorByEmail'
	| 'owners'
	| 'addOperator'
	| 'changeOperator'
	| 'removeOperator'
	| 'rememberRevocation'
	| 'revokedTurn'
>;

const selected = (db: SqlTx) =>
	db.sql`select ${t.id}, ${t.issuer}, ${t.subject}, ${t.email}, ${t.name},
		${t.role}, ${t.createdAt} as "createdAt", ${t.updatedAt} as "updatedAt"
		from ${t}`;

/** The one row `condition` matches, or `null`. */
async function one(
	db: SqlTx,
	condition: ReturnType<SqlTx['sql']>,
): Promise<Operator | null> {
	const [found] = await db.sql<Operator>`${selected(db)} where ${condition}`;
	return found ?? null;
}

/** The operators and their revocations. */
export function operatorRows(db: SqlDb): OperatorRows {
	return {
		operatorOf: ({ issuer, subject }, tx = db) =>
			one(tx, tx.sql`${t.issuer} = ${issuer} and ${t.subject} = ${subject}`),
		operators: () =>
			db.sql<Operator>`${selected(db)} order by ${t.createdAt}, ${t.id}`.all(),
		operatorById: async (id, tx) =>
			isUuid(id) ? one(tx, tx.sql`${t.id} = ${id}`) : null,
		operatorByEmail: (email, tx) => one(tx, tx.sql`${t.email} = ${email}`),
		owners: (tx) =>
			tx.sql<Operator>`${selected(tx)} where ${t.role} = ${'owner'}`.all(),
		async addOperator(row, tx) {
			const [made] = await tx.insert(t).values(row).returning();
			return made as Operator;
		},
		async changeOperator(id, set, tx) {
			const [changed] = await tx
				.update(t)
				.set(set)
				.where(eq(t.id, id))
				.returning();
			if (changed === undefined) {
				throw new Error('alxia-operators: no operator to change');
			}
			return changed as Operator;
		},
		async removeOperator(id, tx) {
			await tx.delete(t).where(eq(t.id, id));
		},
		async rememberRevocation({ issuer, subject }, revokedAt, revokedTurn, tx) {
			await tx
				.insert(revocations)
				.values({ issuer, subject, revokedAt, revokedTurn })
				.onConflictDoUpdate({
					target: [revocations.issuer, revocations.subject],
					set: { revokedAt, revokedTurn },
				});
		},
		async revokedTurn({ issuer, subject }, tx) {
			const [found] = await tx.sql<{ turn: number }>`
				select ${revocations.revokedTurn} as "turn" from ${revocations}
				where ${and(
					eq(revocations.issuer, issuer),
					eq(revocations.subject, subject),
				)}`;
			return found?.turn ?? null;
		},
	};
}
