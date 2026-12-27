import { actorOf, normalizeEmail } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { revokePending } from '../invitations/end';
import { isRole, type Role } from '../roles';
import { refuseLastOwner } from './last-owner';
import { findOperator, type Operator, toOperator } from './operator';

export const GRANT_ACTOR = 'cli:operators:grant';

export interface GrantInput {
	email: string;
	role: Role;
}

/**
 * Makes the account holding `email` an operator, or gives that operator the
 * role: the server command, with no actor to check. The account must exist,
 * be able to sign in and have verified the address. Safe to repeat.
 */
export async function grantOperator(
	context: Context,
	{ email, role }: GrantInput,
): Promise<Operator> {
	if (!isRole(role)) throw new OperatorError('ROLE_INVALID');
	const wanted = normalizeEmail(email);
	const account = await context.accounts.findByEmail(wanted);
	if (account === null) throw new OperatorError('ACCOUNT_NOT_FOUND');
	if (!account.emailVerified) {
		throw new OperatorError('EMAIL_NOT_VERIFIED');
	}
	if (normalizeEmail(account.email) !== wanted) {
		throw new OperatorError('EMAIL_MISMATCH');
	}
	return context.locked(async (session) => {
		if (!(await context.accounts.active(account))) {
			throw new OperatorError('ACCOUNT_DISABLED');
		}
		const operators = context.store.operators.withSession(session);
		const current = await findOperator(context, account, session);
		if (current !== null && role !== 'owner') {
			await refuseLastOwner(context, current, session);
		}
		if (current?.role === 'owner' && role !== 'owner') {
			const sent = await context.store.invitations
				.withSession(session)
				.findMany({
					filter: {
						status: 'pending',
						'invitedBy.issuer': current.issuer,
						'invitedBy.subject': current.subject,
					},
				});
			await revokePending(context, sent, GRANT_ACTOR, session);
		}
		const now = context.clock();
		const copies = { email: wanted, name: account.name ?? null, role };
		const written =
			current === null
				? await operators.create({
						issuer: account.issuer,
						subject: account.subject,
						...copies,
						createdAt: now,
						updatedAt: now,
					})
				: await operators.update(current.id, { ...copies, updatedAt: now });
		await context.audit.record(
			{
				actor: GRANT_ACTOR,
				action: 'operator.grant',
				target: { type: 'operator', id: actorOf(account) },
				role,
			},
			{ session },
		);
		return toOperator(written);
	});
}
