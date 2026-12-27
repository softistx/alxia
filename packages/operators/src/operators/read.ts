import type { AccountKey } from '../account';
import type { Context } from '../context';
import type { Role } from '../roles';
import { findOperator, type Operator, toOperator } from './operator';

export async function roleOf(
	context: Context,
	account: AccountKey,
): Promise<Role | null> {
	await context.ready();
	return (await findOperator(context, account))?.role ?? null;
}

/** Every operator, oldest first. */
export async function listOperators(context: Context): Promise<Operator[]> {
	await context.ready();
	const found = await context.store.operators.findMany({
		sort: { createdAt: 1 },
	});
	return found.map(toOperator);
}
