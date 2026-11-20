import type { EntryContext } from 'react-router';
import { alxiaContext, type ProviderLike } from '../context';

/** What the entry reads of a router context: `staticHandlerContext.loaderData`, as in React Router 8.x (checked on 8.5). */
type Holder = Pick<EntryContext['staticHandlerContext'], 'loaderData'>;

/** Whether the root route has data (a loader that ran and returned `null` counts). */
export function hasRootData(routerContext: { staticHandlerContext: Holder }) {
	return ROOT in (routerContext.staticHandlerContext.loaderData ?? {});
}

/** The root route's id in React Router's framework mode. */
const ROOT = 'root';

/**
 * The root's loader data when the root's loader did not run: the request's
 * `language`, if a middleware (`@softistx/alxia-language`) put one on alxia's context.
 * `undefined` when none did, or when the request did not come through alxia.
 */
export function languageData(
	context: ProviderLike,
): Record<string, unknown> | undefined {
	const value = context.get(alxiaContext);
	if (typeof value !== 'object' || value === null || !('language' in value)) {
		return undefined;
	}
	return typeof value.language === 'string'
		? { language: value.language }
		: undefined;
}

/**
 * A middleware that throws (an access gate) makes React Router skip every
 * loader and render the root's error boundary, so the root's loader data is
 * missing. Puts `data` there, in what the server renders from
 * (`staticHandlerContext`), unless the root's loader ran. What the client
 * hydrates from was encoded before the entry ran and stays without it: the
 * root reads the language from `<html lang>` there (`createPageLanguage`).
 */
export function fillRootData(
	routerContext: { staticHandlerContext: Holder },
	data: Record<string, unknown> | undefined,
): void {
	if (!data) return;
	const holder = routerContext.staticHandlerContext;
	const loaderData = holder.loaderData ?? {};
	holder.loaderData = loaderData;
	if (!(ROOT in loaderData)) loaderData[ROOT] = data;
}
