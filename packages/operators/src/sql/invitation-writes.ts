import { eq, lt } from '@softistx/sql';
import { ENDED_INVITATION_SECONDS } from '../invitations/invitation';
import type { Sending, Store } from '../store/port';
import type { SqlTx } from './db';
import { type InvitationRow, toRecord } from './invitation-record';
import { platformOperatorInvitations as t } from './tables';

type InvitationWrites = Pick<
	Store<SqlTx>,
	'replaceInvitation' | 'resendInvitation' | 'endInvitation'
>;

const columns = ({ invitedBy, ...sending }: Sending) => ({
	...sending,
	inviterIssuer: invitedBy.issuer,
	inviterSubject: invitedBy.subject,
});

export function invitationWrites(): InvitationWrites {
	return {
		async replaceInvitation({ email, role, ...sending }, hashFor, tx) {
			// PostgreSQL has no expiry index: the old ended rows go as new ones come.
			const horizon =
				sending.sentAt.getTime() - ENDED_INVITATION_SECONDS * 1000;
			await tx.delete(t).where(lt(t.endedAt, new Date(horizon)));
			await tx.delete(t).where(eq(t.email, email));
			const id = Bun.randomUUIDv7();
			const [made] = await tx
				.insert(t)
				.values({
					id,
					email,
					role,
					...columns({ ...sending, tokenHash: hashFor(id) }),
					status: 'pending',
					createdAt: sending.sentAt,
					endedAt: null,
				})
				.returning();
			return toRecord(made as InvitationRow);
		},
		async resendInvitation(id, sending, tx) {
			const [changed] = await tx
				.update(t)
				.set(columns(sending))
				.where(eq(t.id, id))
				.returning();
			if (changed === undefined) {
				throw new Error('alxia-operators: no invitation to send again');
			}
			return toRecord(changed as InvitationRow);
		},
		async endInvitation(id, status, endedAt, tx) {
			await tx.update(t).set({ status, endedAt }).where(eq(t.id, id));
		},
	};
}
