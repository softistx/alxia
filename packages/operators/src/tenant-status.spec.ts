import { describe, expect, it } from 'bun:test';
import { requireTenantAccess, type TenantStatus } from './tenant-status';

describe('requireTenantAccess', () => {
	it('lets an active tenant read and write', () => {
		requireTenantAccess('active', 'read');
		requireTenantAccess('active', 'write');
	});

	it('keeps a suspended tenant read-only', () => {
		requireTenantAccess('suspended', 'read');
		expect(() => requireTenantAccess('suspended', 'write')).toThrow(
			'TENANT_SUSPENDED',
		);
	});

	it('takes a missing status as suspended', () => {
		expect(() =>
			requireTenantAccess(undefined as unknown as TenantStatus, 'write'),
		).toThrow('TENANT_SUSPENDED');
	});
});
