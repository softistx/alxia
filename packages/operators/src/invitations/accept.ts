import type { ClientSession } from 'mongodb';
import { type Account, actorOf, normalizeEmail } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { findOperator, type Operator, toOperator } from '../operators/operator';
import { revokedSince } from '../operators/revocation';
import { parseToken, secretMatches } from './token';

/**
 * Makes `account` an operator with the invitation's role, once: the token is
 * the one e-mailed, not expired, and the account has verified that address.
 * A token that cannot work is refused by a plain read, without the lock.
 */
export async function accept(
	context: Context,
	token: string,
	account: Account,
): Promise<Operator> {
	const parsed = parseToken(token);
	if (parsed === null) throw new OperatorError('INVITATION_INVALID');
	await context.ready();
	await usableInvitation(context, parsed);
	return context.locked(async (session) => {
		// Checked again: it may have changed before the lock was taken.
		const found = await usableInvitation(context, parsed, session);
		if (!account.emailVerified) {
			throw new OperatorError('EMAIL_NOT_VERIFIED');
		}
		if (normalizeEmail(account.email) !== found.email) {
			throw new OperatorError('EMAIL_MISMATCH');
		}
		if (!(await context.accounts.active(account))) {
			throw new OperatorError('ACCOUNT_DISABLED');
		}
		if (await revokedSince(context, account, found.sentTurn, session)) {
			throw new OperatorError('INVITATION_INVALID');
		}
		if (found.role === 'owner') {
			await requireOwnerStill(context, found.invitedBy, session);
		}
		if ((await findOperator(context, account, session)) !== null) {
			throw new OperatorError('ALREADY_OPERATOR');
		}
		const now = context.clock();
		await context.store.invitations
			.withSession(session)
			.update(found._id, { status: 'accepted', endedAt: now });
		const created = await context.store.operators.withSession(session).create({
			issuer: account.issuer,
			subject: account.subject,
			email: found.email,
			name: account.name ?? null,
			role: found.role,
			createdAt: now,
			updatedAt: now,
		});
		await context.audit.record(
			{
				actor: actorOf(account),
				action: 'operator.accept',
				target: { type: 'operator', id: actorOf(account) },
				role: found.role,
			},
			{ session },
		);
		return toOperator(created);
	});
}

/** The pending, unexpired invitation this token opens; else `INVITATION_INVALID`. */
async function usableInvitation(
	context: Context,
	{ invitationId, secret }: { invitationId: string; secret: string },
	session?: ClientSession,
) {
	const found = await context.store.invitations
		.withSession(session)
		.findById(invitationId);
	if (
		found === undefined ||
		!secretMatches(secret, found.tokenHash) ||
		found.status !== 'pending' ||
		found.expiresAt.getTime() <= context.clock().getTime()
	) {
		throw new OperatorError('INVITATION_INVALID');
	}
	return found;
}

/** An owner invitation whose inviter is no longer an owner who can sign in is void. */
async function requireOwnerStill(
	context: Context,
	invitedBy: { issuer: string; subject: string },
	session: ClientSession,
): Promise<void> {
	const inviter = await findOperator(context, invitedBy, session);
	if (inviter?.role !== 'owner' || !(await context.accounts.active(inviter))) {
		throw new OperatorError('INVITATION_INVALID');
	}
}
