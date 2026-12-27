import { OperatorError } from './errors';

export const TENANT_STATUSES = ['active', 'suspended'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

/**
 * The guard of a tenant's entry point: a suspended tenant is read-only, so a
 * `write` is refused with `TENANT_SUSPENDED` and a `read` passes. A status
 * other than `active`, a missing one included, counts as suspended.
 */
export function requireTenantAccess(
	status: TenantStatus,
	access: 'read' | 'write',
): void {
	if (access !== 'read' && status !== 'active') {
		throw new OperatorError('TENANT_SUSPENDED');
	}
}
