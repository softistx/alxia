import type { ClientSession } from 'mongodb';
import { type Account, actorOf, normalizeEmail } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { findOperator, type Operator, toOperator } from '../operators/operator';
import { parseToken, secretMatches } from './token';

/**
 * Makes `account` an operator with the invitation's role, once: the token is
 * the one e-mailed, not expired, and the account has verified that address.
 */
export function accept(
	context: Context,
	token: string,
	account: Account,
): Promise<Operator> {
	const parsed = parseToken(token);
	if (parsed === null) throw new OperatorError('INVITATION_INVALID');
	return context.locked(async (session) => {
		const invitations = context.store.invitations.withSession(session);
		const found = await invitations.findById(parsed.invitationId);
		const now = context.clock();
		if (
			found === undefined ||
			!secretMatches(parsed.secret, found.tokenHash) ||
			found.status !== 'pending' ||
			found.expiresAt.getTime() <= now.getTime()
		) {
			throw new OperatorError('INVITATION_INVALID');
		}
		if (!account.emailVerified) {
			throw new OperatorError('EMAIL_NOT_VERIFIED');
		}
		if (normalizeEmail(account.email) !== found.email) {
			throw new OperatorError('EMAIL_MISMATCH');
		}
		if (!(await context.accounts.active(account))) {
			throw new OperatorError('ACCOUNT_DISABLED');
		}
		if (found.role === 'owner') {
			await requireOwnerStill(context, found.invitedBy, session);
		}
		if ((await findOperator(context, account, session)) !== null) {
			throw new OperatorError('ALREADY_OPERATOR');
		}
		await invitations.update(found._id, { status: 'accepted' });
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
				target: { type: 'operator', id: created.id },
			},
			{ session },
		);
		return toOperator(created);
	});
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
