import { redirect } from 'react-router';
import { isApiErrorLike } from '../errors/api-error';
import { nextOf } from '../errors/page-path';
import { routeError } from '../errors/route-error';
import { challengeCleared } from './cookies';
import type { FlowContext } from './flow-types';
import { revokeSession } from './land';
import { HOME, safeNext, signInPath } from './model';

/** The `next` a sign-in page was opened with, safe to redirect to. */
export const nextParam = (request: Request): string =>
	safeNext(new URL(request.url).searchParams.get('next'));

/**
 * The sign-in page, coming back to this request's page afterwards, with the
 * session cookie cleared: what a page answers without a (live) session. A
 * request that carried a session cookie says it ended when `endedParam` is
 * set.
 */
export function signInRedirect<L extends string, C>(
	{ options, paths }: FlowContext<L, C>,
	request: Request,
): Response {
	const { endedParam, cookies } = options;
	const query =
		endedParam && cookies.read(request) ? { [endedParam]: '1' } : undefined;
	return redirect(
		signInPath(nextOf(request.url), {
			path: paths.signIn,
			...(query && { query }),
		}),
		{ headers: { 'Set-Cookie': cookies.destroy() } },
	);
}

/**
 * For the sign-in pages: the viewer when the cookie holds a live session,
 * `null` when the API refuses it (a 401), `undefined` without a cookie or
 * when the API cannot tell.
 */
export async function viewer<L extends string, C, V>(
	{ options }: FlowContext<L, C>,
	request: Request,
	read: (token: string) => Promise<V | null>,
	token: string | null | undefined = options.cookies.token(request),
): Promise<V | null | undefined> {
	if (!token) return undefined;
	try {
		return await read(token);
	} catch (error) {
		return isApiErrorLike(error) && error.status === 401 ? null : undefined;
	}
}

/**
 * The signed-in viewer, else the sign-in redirect. Its `headers` move the
 * cookie's expiry to the session's when the API moved it.
 */
export async function requireViewer<L extends string, C, V>(
	context: FlowContext<L, C>,
	request: Request,
	read: (token: string) => Promise<V | null>,
	expiresAt: (viewer: V) => string | null,
): Promise<{ viewer: V; headers: HeadersInit }> {
	const session = context.options.cookies.read(request);
	if (!session) throw signInRedirect(context, request);
	let found: V | null;
	try {
		found = await read(session.token);
	} catch (error) {
		if (isApiErrorLike(error) && error.status === 401) {
			throw signInRedirect(context, request);
		}
		throw routeError(error);
	}
	if (!found) throw signInRedirect(context, request);
	return {
		viewer: found,
		headers: context.options.cookies.refreshed(session, expiresAt(found)),
	};
}

/** The `next` a sign-out body carries: a string, else the home page. */
function nextOfBody(body: unknown): string {
	if (typeof body !== 'object' || body === null) return HOME;
	const { next } = body as { next?: unknown };
	return typeof next === 'string' ? next : HOME;
}

/**
 * Ends the session and goes to the sign-in page (`?signed-out=1`, plus the
 * body's `next` when it is a safe path of the site), or to `to`. The body is read as JSON first: JSON and same-origin only, so
 * another site cannot sign the user out.
 */
export async function signOut<L extends string, C>(
	flow: FlowContext<L, C>,
	request: Request,
	{
		to,
		context,
	}: {
		readonly to?: string | undefined;
		readonly context?: C | undefined;
	} = {},
): Promise<Response> {
	const { options, paths } = flow;
	const body = await options.json.readJson(request);
	await revokeSession(flow, request, { context });
	const headers = new Headers();
	headers.append('Set-Cookie', options.cookies.destroy());
	for (const cookie of challengeCleared(options.cookies)) {
		headers.append('Set-Cookie', cookie);
	}
	for (const cookie of options.clear?.() ?? []) {
		headers.append('Set-Cookie', cookie);
	}
	return redirect(
		to === undefined
			? signInPath(nextOfBody(body), {
					path: paths.signIn,
					query: { 'signed-out': '1' },
				})
			: safeNext(to),
		{ headers },
	);
}
