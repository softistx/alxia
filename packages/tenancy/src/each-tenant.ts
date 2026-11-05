import type { Mongo } from '@softistx/mongo';
import type { EachTenantOptions, Tenant, TenantResult } from './types';

/**
 * Runs `fn` on each tenant in turn, with the database `open` gives. By
 * default the first failure (an `open` or an `fn`) rejects and ends the loop;
 * with `onError: 'collect'` every tenant is visited and each outcome settled.
 */
export async function visitTenants<C, T extends Tenant, R>(
	tenants: readonly T[],
	open: (tenant: T) => Promise<Mongo<C>>,
	fn: (tenant: T, mongo: Mongo<C>) => Promise<R>,
	options: EachTenantOptions = {},
): Promise<R[] | TenantResult<T, R>[]> {
	if (options.onError !== 'collect') {
		const values: R[] = [];
		for (const tenant of tenants) {
			values.push(await fn(tenant, await open(tenant)));
		}
		return values;
	}
	const settled: TenantResult<T, R>[] = [];
	for (const tenant of tenants) {
		try {
			settled.push({
				tenant,
				ok: true,
				value: await fn(tenant, await open(tenant)),
			});
		} catch (error) {
			settled.push({ tenant, ok: false, error });
		}
	}
	return settled;
}
