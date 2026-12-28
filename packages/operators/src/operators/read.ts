import type { AccountKey } from '../account';
import type { Context } from '../context';
import type { Role } from '../roles';
import type { Operator } from './operator';

export async function roleOf<Tx>(
	context: Context<Tx>,
	account: AccountKey,
): Promise<Role | null> {
	await context.ready();
	return (await context.store.operatorOf(account))?.role ?? null;
}

/** Every operator, oldest first. */
export async function listOperators<Tx>(
	context: Context<Tx>,
): Promise<Operator[]> {
	await context.ready();
	return context.store.operators();
}
