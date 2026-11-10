import { useMemo } from 'react';
import { useMatches } from 'react-router';
import type { HelpFlows } from './load';
import { type HelpAnswer, resolveHelp } from './resolve';

/**
 * The help for the screen the user is on: the flows citing a current route
 * match (by route id), the user's roles that have one with the first
 * preselected, the other roles, and the roles' overviews when no flow covers
 * the screen. Pass `help` from `loadHelpFlows` (built once, at module level).
 */
export function useHelpFlows(
	help: HelpFlows,
	options: { readonly roles: readonly string[] },
): HelpAnswer {
	const ids = useMatches()
		.map((match) => match.id)
		.join('\n');
	const roles = options.roles.join('\n');
	return useMemo(
		() =>
			resolveHelp(help, ids.split('\n'), roles === '' ? [] : roles.split('\n')),
		[help, ids, roles],
	);
}
