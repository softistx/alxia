import type { ReadDocumentOf } from '@softistx/mongo';
import type { ClientSession } from 'mongodb';
import type { AccountKey } from '../account';
import type { operatorsCollection } from '../collections';
import type { Context } from '../context';
import { type ForbiddenReason, OperatorError } from '../errors';
import { type Permission, type Role, roleAllows } from '../roles';

/** An operator. `email` and `name` are display copies of the account's. */
export interface Operator extends AccountKey {
	id: string;
	email: string;
	name: string | null;
	role: Role;
	createdAt: Date;
	updatedAt: Date;
}

export const toOperator = (
	found: ReadDocumentOf<typeof operatorsCollection>,
): Operator => ({
	id: found.id,
	issuer: found.issuer,
	subject: found.subject,
	email: found.email,
	name: found.name,
	role: found.role,
	createdAt: found.createdAt,
	updatedAt: found.updatedAt,
});

export async function findOperator(
	context: Context,
	{ issuer, subject }: AccountKey,
	session?: ClientSession,
): Promise<Operator | null> {
	const found = await context.store.operators
		.withSession(session)
		.findFirst({ issuer, subject });
	return found === undefined ? null : toOperator(found);
}

const forbidden = (reason: ForbiddenReason): OperatorError =>
	new OperatorError('FORBIDDEN', undefined, reason);

/** The operator behind `account`, when its role holds `permission`; else `FORBIDDEN`. */
export async function requireOperator(
	context: Context,
	account: AccountKey,
	permission: Permission,
	session?: ClientSession,
): Promise<Operator> {
	const operator = await findOperator(context, account, session);
	if (operator === null) throw forbidden('not-operator');
	if (!roleAllows(operator.role, permission)) throw forbidden('role');
	return operator;
}

/** The owner behind a mutation: `FORBIDDEN` also when the account can no longer sign in. */
export async function requireManager(
	context: Context,
	actor: AccountKey,
	session: ClientSession,
): Promise<Operator> {
	const operator = await requireOperator(context, actor, 'manage', session);
	if (!(await context.accounts.active(operator))) {
		throw forbidden('inactive');
	}
	return operator;
}
