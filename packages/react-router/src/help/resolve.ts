import type { HelpFlow } from './types';
import type { HelpFlows } from './load';

/** What the help panel shows: the shape of `HelpSheet`'s props. */
export interface HelpAnswer {
	/** Flows for the current screen, or the role overviews when none covers it. */
	readonly flows: readonly HelpFlow[];
	/** True when `flows` are the overviews: no flow covers this screen. */
	readonly fallback: boolean;
	/** The user's roles that have a flow in `flows`, the tabs. */
	readonly roles: readonly string[];
	/** The tab opened first: the user's first role with a flow here. */
	readonly role: string | undefined;
	/** Every role that has a flow in `flows`, for "see as…". */
	readonly allRoles: readonly string[];
	/** `allRoles` the user does not have. */
	readonly otherRoles: readonly string[];
}

/**
 * Pure core of `useHelpFlows`. `routeIds` are the ids of the current
 * matches, root first; a flow covers the screen when it cites any of them.
 * The user's roles keep their order, so the first one with a flow wins.
 */
export function resolveHelp(
	help: HelpFlows,
	routeIds: readonly string[],
	userRoles: readonly string[],
): HelpAnswer {
	const covering = help.flows.filter(
		(flow) => !flow.overview && flow.routes.some((id) => routeIds.includes(id)),
	);
	const fallback = covering.length === 0;
	const flows = fallback
		? help.flows.filter((flow) => flow.overview)
		: covering;
	const have = new Set(flows.flatMap((flow) => flow.roles));
	const roles = userRoles.filter((role) => have.has(role));
	const allRoles = help.roles.filter((role) => have.has(role));
	return {
		flows,
		fallback,
		roles,
		role: roles[0],
		allRoles,
		otherRoles: allRoles.filter((role) => !userRoles.includes(role)),
	};
}
