import { unknownOrganization } from './errors';
import type { Tenant, TenantRegistry } from './types';

/**
 * Moves a tenant `prepare` left in `provisioning` to `active`, through the
 * registry the store holds. An `active` tenant is returned as it is. A tenant
 * the registry does not know, or an `archived` one, is a `TenancyError`
 * `tenancy.errors.unknown-organization`. Safe to call concurrently: when the
 * registry rejects (a lost version race) and the tenant is now `active`, it
 * is returned.
 */
export async function activateTenant<T extends Tenant>(
	registry: TenantRegistry<T>,
	tenantId: string,
	actor: string,
): Promise<T> {
	const tenant = await registry.findById(tenantId);
	if (!tenant || tenant.status === 'archived') throw unknownOrganization();
	if (tenant.status === 'active') return tenant;
	try {
		return await registry.activate(tenant, actor);
	} catch (error) {
		// A concurrent activation wins the version check: its result is ours.
		const now = await registry.findById(tenantId);
		if (now?.status === 'active') return now;
		throw error;
	}
}
