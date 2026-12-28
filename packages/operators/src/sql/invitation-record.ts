import type { InvitationRecord } from '../store/port';
import type { SqlTx } from './db';
import { platformOperatorInvitations as t } from './tables';

/** A row as read or returned: the inviter in two columns. */
export interface InvitationRow extends Omit<InvitationRecord, 'invitedBy'> {
	inviterIssuer: string;
	inviterSubject: string;
}

export const toRecord = ({
	inviterIssuer,
	inviterSubject,
	...row
}: InvitationRow): InvitationRecord => ({
	...row,
	invitedBy: { issuer: inviterIssuer, subject: inviterSubject },
});

export const selectedInvitations = (db: SqlTx) =>
	db.sql`select ${t.id}, ${t.email}, ${t.role}, ${t.status},
		${t.tokenHash} as "tokenHash",
		${t.inviterIssuer} as "inviterIssuer",
		${t.inviterSubject} as "inviterSubject",
		${t.sentAt} as "sentAt", ${t.sentTurn} as "sentTurn",
		${t.expiresAt} as "expiresAt", ${t.createdAt} as "createdAt",
		${t.endedAt} as "endedAt"
		from ${t}`;
