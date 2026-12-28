import { type Account, actorOf, normalizeEmail } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import type { Operator } from '../operators/operator';
import { revokedSince } from '../operators/revocation';
import { parseToken, secretMatches } from './token';

/**
 * Makes `account` an operator with the invitation's role, once: the token is
 * the one e-mailed, not expired, and the account has verified that address.
 * A token that cannot work is refused by a plain read, without the lock.
 */
export async function accept<Tx>(
	context: Context<Tx>,
	token: string,
	account: Account,
): Promise<Operator> {
	const parsed = parseToken(token);
	if (parsed === null) throw new OperatorError('INVITATION_INVALID');
	await context.ready();
	await usableInvitation(context, parsed);
	return context.locked(async (tx) => {
		// Checked again: it may have changed before the lock was taken.
		const found = await usableInvitation(context, parsed, tx);
		if (!account.emailVerified) {
			throw new OperatorError('EMAIL_NOT_VERIFIED');
		}
		if (normalizeEmail(account.email) !== found.email) {
			throw new OperatorError('EMAIL_MISMATCH');
		}
		if (!(await context.accounts.active(account))) {
			throw new OperatorError('ACCOUNT_DISABLED');
		}
		if (await revokedSince(context, account, found.sentTurn, tx)) {
			throw new OperatorError('INVITATION_INVALID');
		}
		if (found.role === 'owner') {
			await requireOwnerStill(context, found.invitedBy, tx);
		}
		if ((await context.store.operatorOf(account, tx)) !== null) {
			throw new OperatorError('ALREADY_OPERATOR');
		}
		const now = context.clock();
		await context.store.endInvitation(found.id, 'accepted', now, tx);
		const created = await context.store.addOperator(
			{
				issuer: account.issuer,
				subject: account.subject,
				email: found.email,
				name: account.name ?? null,
				role: found.role,
				createdAt: now,
				updatedAt: now,
			},
			tx,
		);
		await context.record(
			{
				actor: actorOf(account),
				action: 'operator.accept',
				target: { type: 'operator', id: actorOf(account) },
				role: found.role,
			},
			tx,
		);
		return created;
	});
}

/** The pending, unexpired invitation this token opens; else `INVITATION_INVALID`. */
async function usableInvitation<Tx>(
	context: Context<Tx>,
	{ invitationId, secret }: { invitationId: string; secret: string },
	tx?: Tx,
) {
	const found = await context.store.invitationById(invitationId, tx);
	if (
		found === null ||
		!secretMatches(secret, found.tokenHash) ||
		found.status !== 'pending' ||
		found.expiresAt.getTime() <= context.clock().getTime()
	) {
		throw new OperatorError('INVITATION_INVALID');
	}
	return found;
}

/** An owner invitation whose inviter is no longer an owner who can sign in is void. */
async function requireOwnerStill<Tx>(
	context: Context<Tx>,
	invitedBy: { issuer: string; subject: string },
	tx: Tx,
): Promise<void> {
	const inviter = await context.store.operatorOf(invitedBy, tx);
	if (inviter?.role !== 'owner' || !(await context.accounts.active(inviter))) {
		throw new OperatorError('INVITATION_INVALID');
	}
}
