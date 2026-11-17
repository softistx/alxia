import { createElement, Fragment, type ReactNode, useState } from 'react';

/**
 * The role a guide opens on: the first of `order` (highest first) the viewer
 * may read, else the first role they may read, else `fallback`.
 */
export function highestGuideRole(
	roles: readonly string[],
	order: readonly string[],
	fallback = order[order.length - 1] ?? '',
): string {
	return order.find((role) => roles.includes(role)) ?? roles[0] ?? fallback;
}

/** What `GuideSheet` hands its `children`. */
export interface GuideSheetState {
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

export interface GuideSheetProps {
	/** The roles the viewer may read, in display order. */
	readonly roles: readonly string[];
	/** The role to open on (see `highestGuideRole`). */
	readonly initialRole: string;
	/** The URL of a role's guide PDF. */
	readonly guideUrl: (role: string) => string;
	/** Renders the sheet, the role picker and the PDF reader. */
	readonly children: (state: GuideSheetState) => ReactNode;
}

/**
 * The state of a role guide reader: the picked role (kept among the roles the
 * viewer may read, falling back to the first when the list changes) and the
 * guide URL. Headless: the sheet, the picker and the PDF reader are the
 * app's own components.
 */
export function GuideSheet(props: GuideSheetProps): ReactNode {
	const { roles, initialRole, guideUrl, children } = props;
	const [picked, setPicked] = useState(initialRole);
	const role = roles.includes(picked) ? picked : (roles[0] ?? initialRole);
	return createElement(
		Fragment,
		null,
		children({
			role,
			roles,
			canPick: roles.length > 1,
			setRole: setPicked,
			file: guideUrl(role),
		}),
	);
}
