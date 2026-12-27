import { describe, expect, it } from 'bun:test';
import { isRole, type Role, roleAllows } from './roles';

describe('roles', () => {
	it('gives each role its permissions and no more', () => {
		const held = (role: Role) =>
			(['view', 'tenants', 'manage'] as const).filter((permission) =>
				roleAllows(role, permission),
			);
		expect(held('owner')).toEqual(['view', 'tenants', 'manage']);
		expect(held('admin')).toEqual(['view', 'tenants']);
		expect(held('viewer')).toEqual(['view']);
	});

	it('gives an unknown role nothing', () => {
		expect(isRole('root')).toBe(false);
		expect(roleAllows('root' as Role, 'view')).toBe(false);
	});

	it('types only the three roles and the three permissions', () => {
		// @ts-expect-error not a role
		expect(roleAllows('root', 'view')).toBe(false);
		// @ts-expect-error not a permission
		expect(roleAllows('owner', 'sample')).toBe(false);
	});
});
