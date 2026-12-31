/**
 * The visitor's address, as `alxiaOf(context).ip` gives it, read through the
 * shared symbol and never by importing `../context`: a page's code imports from
 * `/clavix`, which shares no chunk with the main entry (`boundary.spec.ts`).
 * `limit.spec.ts` holds the two equal. No request header is ever read here.
 */

import type { RouterContext } from 'react-router';
import type { ProviderLike } from '../context';

/** Where `../context` keeps the context key `alxiaOf` reads. */
const SHARED = Symbol.for('@softistx/alxia-react-router:context@1');

interface Shared {
	readonly missing: symbol;
	readonly context: RouterContext<unknown>;
}

/** `undefined` when the server does not know the address. */
export function visitorIp(
	context: ProviderLike | undefined,
): string | undefined {
	if (context === undefined) {
		throw new Error(
			'sign-in limit: the loader got no context, so the visitor’s address is unknown. Pass the loader its whole args, (args) => route.loader(args), not route.loader({ request: args.request }).',
		);
	}
	const shared = Reflect.get(globalThis, SHARED) as Shared | undefined;
	const alxia = shared && context.get(shared.context);
	if (shared === undefined || alxia === shared.missing) {
		throw new Error(
			'sign-in limit: this request has no alxia context, so the visitor’s address is unknown. Serve the React Router app through alxia: add alxia() from @softistx/alxia-react-router/vite to vite.config.ts’s plugins, or serve the build through reactRouter() from @softistx/alxia-react-router.',
		);
	}
	return (alxia as { readonly ip?: string | undefined }).ip || undefined;
}
