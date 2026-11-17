import { useState } from 'react';

/**
 * The role a guide opens on: the first of `order` (highest first) the viewer
 * may read, else the first role they may read, else `fallback` (the last of
 * `order`: with no role at all, that is what opens).
 */
export function highestGuideRole(
	roles: readonly string[],
	order: readonly string[],
	fallback = order[order.length - 1] ?? '',
): string {
	return order.find((role) => roles.includes(role)) ?? roles[0] ?? fallback;
}

/** What `useGuideRole` answers. */
export interface GuideRoleState {
	/** The role being read: always one of `roles`. */
	readonly role: string;
	/** The roles the viewer may read, in display order. */
	readonly roles: readonly string[];
	/** True when there is more than one role, so a picker is worth showing. */
	readonly canPick: boolean;
	readonly setRole: (role: string) => void;
	/** `guideUrl(role)`: key the PDF reader on it so a role change reloads it. */
	readonly file: string;
}

export interface UseGuideRoleOptions {
	/** The roles the viewer may read, in display order. */
	readonly roles: readonly string[];
	/** The role to open on (see `highestGuideRole`). */
	readonly initialRole: string;
	/** The URL of a role's guide PDF. */
	readonly guideUrl: (role: string) => string;
}

/**
 * The state of a role guide reader: the picked role (kept among the roles the
 * viewer may read, falling back to the first when the list changes) and the
 * guide URL. The sheet, the picker and the PDF reader are the app's own.
 */
export function useGuideRole(options: UseGuideRoleOptions): GuideRoleState {
	const { roles, initialRole, guideUrl } = options;
	const [picked, setPicked] = useState(initialRole);
	const role = roles.includes(picked) ? picked : (roles[0] ?? initialRole);
	return {
		role,
		roles,
		canPick: roles.length > 1,
		setRole: setPicked,
		file: guideUrl(role),
	};
}
