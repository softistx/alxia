import type { AccountKey } from '../account';
import type { Store } from '../store/port';
import type { SqlDb, SqlTx } from './db';
import { isUuid } from './ids';
import {
	type InvitationRow,
	selectedInvitations,
	toRecord,
} from './invitation-record';
import { platformOperatorInvitations as t } from './tables';

type InvitationReads = Pick<
	Store<SqlTx>,
	| 'pendingInvitations'
	| 'invitationById'
	| 'invitationTo'
	| 'pendingSentBy'
	| 'pendingAbout'
	| 'countOpen'
>;

type Fragment = ReturnType<SqlTx['sql']>;

async function matching(db: SqlTx, rest: Fragment) {
	const found = await db.sql<InvitationRow>`${selectedInvitations(db)} ${rest}`;
	return found.map(toRecord);
}

const pending = (db: SqlTx) => db.sql`${t.status} = ${'pending'}`;

const sentBy = (db: SqlTx, { issuer, subject }: AccountKey) =>
	db.sql`(${t.inviterIssuer} = ${issuer} and ${t.inviterSubject} = ${subject})`;

export function invitationReads(db: SqlDb): InvitationReads {
	return {
		pendingInvitations: () =>
			matching(
				db,
				db.sql`where ${pending(db)} order by ${t.createdAt}, ${t.id}`,
			),
		async invitationById(id, tx = db) {
			if (!isUuid(id)) return null;
			const [found] = await matching(tx, tx.sql`where ${t.id} = ${id}`);
			return found ?? null;
		},
		async invitationTo(email, tx) {
			const [found] = await matching(tx, tx.sql`where ${t.email} = ${email}`);
			return found ?? null;
		},
		pendingSentBy: (inviter, tx) =>
			matching(tx, tx.sql`where ${pending(tx)} and ${sentBy(tx, inviter)}`),
		pendingAbout: (email, inviter, tx) =>
			matching(
				tx,
				tx.sql`where ${pending(tx)}
					and (${t.email} = ${email} or ${sentBy(tx, inviter)})`,
			),
		async countOpen(now, tx) {
			const [found] = await tx.sql<{ open: number }>`
				select count(*)::int as "open" from ${t}
				where ${pending(tx)} and ${t.expiresAt} > ${now}`;
			return found?.open ?? 0;
		},
	};
}
