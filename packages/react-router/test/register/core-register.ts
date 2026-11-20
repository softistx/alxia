// `alxiaOf(context)` and `context.alxia` with no type argument and no server registered here,
// typed by the base `@softistx/alxia`'s `Register` names. A program of its own:
// the package's typecheck reads both `Register`s unregistered.
import { alxia } from '@softistx/alxia';
import { alxiaOf } from '@softistx/alxia-react-router';
import type { RouterContextProvider } from 'react-router';

const base = alxia().derive(() => ({ tenant: 'acme' }));

declare module '@softistx/alxia' {
	interface Register {
		context: typeof base;
	}
}

export function tenant(context: Readonly<RouterContextProvider>): string {
	return alxiaOf(context).tenant;
}

export function missing(context: Readonly<RouterContextProvider>) {
	// @ts-expect-error: the base derives no `user`
	return alxiaOf(context).user;
}

// `context.alxia` is typed through the same `Register`, with no call.
export function shorthand(context: Readonly<RouterContextProvider>) {
	const { tenant, server } = context.alxia;
	// @ts-expect-error: the base derives no `user`
	context.alxia.user;
	const same = context.alxia;
	// @ts-expect-error: read-only, as the provider's own keys
	context.alxia = same;
	return { tenant, port: server?.port };
}
