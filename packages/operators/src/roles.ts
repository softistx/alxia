/** The platform roles, strongest first. */
export const ROLES = ['owner', 'admin', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

/**
 * What an operator may do: `view` reads, `tenants` manages tenants, `manage`
 * manages operators and tenants. None of them gives access to a tenant's
 * content.
 */
export type Permission = 'view' | 'tenants' | 'manage';

const PERMISSIONS: Record<Role, readonly Permission[]> = {
	owner: ['view', 'tenants', 'manage'],
	admin: ['view', 'tenants'],
	viewer: ['view'],
};

/** Whether `value` is one of `ROLES`. */
export const isRole = (value: unknown): value is Role =>
	(ROLES as readonly unknown[]).includes(value);

/** Whether a role holds a permission; an unknown role holds none. */
export const roleAllows = (role: Role, permission: Permission): boolean =>
	isRole(role) && PERMISSIONS[role].includes(permission);
