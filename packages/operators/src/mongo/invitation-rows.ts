import type { ReadDocumentOf } from '@softistx/mongo';
import { type ClientSession, ObjectId } from 'mongodb';
import type { AccountKey } from '../account';
import type { InvitationRecord, Store } from '../store/port';
import type { invitationsCollection } from './collections';
import type { Handles } from './handles';

type InvitationRows = Pick<
	Store<ClientSession>,
	| 'pendingInvitations'
	| 'invitationById'
	| 'invitationTo'
	| 'pendingSentBy'
	| 'pendingAbout'
	| 'countOpen'
	| 'replaceInvitation'
	| 'resendInvitation'
	| 'endInvitation'
>;

const toRecord = (
	found: ReadDocumentOf<typeof invitationsCollection>,
): InvitationRecord => ({
	id: found.id,
	email: found.email,
	role: found.role,
	status: found.status,
	invitedBy: {
		issuer: found.invitedBy.issuer,
		subject: found.invitedBy.subject,
	},
	sentAt: found.sentAt,
	expiresAt: found.expiresAt,
	tokenHash: found.tokenHash,
	sentTurn: found.sentTurn,
	createdAt: found.createdAt,
	endedAt: found.endedAt,
});

const orNull = (
	found: ReadDocumentOf<typeof invitationsCollection> | undefined,
): InvitationRecord | null => (found === undefined ? null : toRecord(found));

const sentBy = ({ issuer, subject }: AccountKey) => ({
	'invitedBy.issuer': issuer,
	'invitedBy.subject': subject,
});

export function invitationRows({ invitations }: Handles): InvitationRows {
	return {
		async pendingInvitations() {
			const found = await invitations.findMany({
				filter: { status: 'pending' },
				sort: { createdAt: 1 },
			});
			return found.map(toRecord);
		},
		async invitationById(id, session) {
			return orNull(await invitations.withSession(session).findById(id));
		},
		async invitationTo(email, session) {
			return orNull(
				await invitations.withSession(session).findFirst({ email }),
			);
		},
		async pendingSentBy(inviter, session) {
			const found = await invitations.withSession(session).findMany({
				filter: { status: 'pending', ...sentBy(inviter) },
			});
			return found.map(toRecord);
		},
		async pendingAbout(email, inviter, session) {
			const found = await invitations.withSession(session).findMany({
				filter: { status: 'pending', $or: [{ email }, sentBy(inviter)] },
			});
			return found.map(toRecord);
		},
		countOpen: (now, session) =>
			invitations
				.withSession(session)
				.count({ status: 'pending', expiresAt: { $gt: now } }),
		async replaceInvitation(row, hashFor, session) {
			const bound = invitations.withSession(session);
			await bound.deleteMany({ email: row.email });
			const _id = new ObjectId();
			const created = await bound.create({
				_id,
				...row,
				tokenHash: hashFor(_id.toHexString()),
				status: 'pending',
				createdAt: row.sentAt,
				endedAt: null,
			});
			return toRecord(created);
		},
		async resendInvitation(id, sending, session) {
			const bound = invitations.withSession(session);
			return toRecord(await bound.update(id, sending));
		},
		async endInvitation(id, status, endedAt, session) {
			await invitations.withSession(session).update(id, { status, endedAt });
		},
	};
}
