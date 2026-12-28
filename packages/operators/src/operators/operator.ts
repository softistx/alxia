import type { AccountKey } from '../account';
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

const forbidden = (reason: ForbiddenReason): OperatorError =>
	new OperatorError('FORBIDDEN', undefined, reason);

/** The operator behind `account`, when its role holds `permission`; else `FORBIDDEN`. */
export async function requireOperator<Tx>(
	context: Context<Tx>,
	account: AccountKey,
	permission: Permission,
	tx?: Tx,
): Promise<Operator> {
	const operator = await context.store.operatorOf(account, tx);
	if (operator === null) throw forbidden('not-operator');
	if (!roleAllows(operator.role, permission)) throw forbidden('role');
	return operator;
}

/** The owner behind a mutation: `FORBIDDEN` also when the account can no longer sign in. */
export async function requireManager<Tx>(
	context: Context<Tx>,
	actor: AccountKey,
	tx: Tx,
): Promise<Operator> {
	const operator = await requireOperator(context, actor, 'manage', tx);
	if (!(await context.accounts.active(operator))) {
		throw forbidden('inactive');
	}
	return operator;
}
