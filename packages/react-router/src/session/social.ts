import { isCrossSite } from '../errors/cross-site';
import { safeNext } from './model/safe-next';
import { sitePath } from './model/site-path';
import { readCookie, serializeCookie } from './serialize';
import {
	type FlowKind,
	flowCookieOf,
	packFlow,
	unpackFlow,
} from './social-flow';
import {
	found,
	type LandContext,
	landLink,
	landOutcome,
	linkRefused,
	signInFailed,
} from './social-land';
import type {
	SocialArgs,
	SocialRoutes,
	SocialRoutesOptions,
} from './social-types';

export type {
	SocialArgs,
	SocialCompleteInput,
	SocialFlowCookie,
	SocialFlowKind,
	SocialOutcome,
	SocialRoutes,
	SocialRoutesOptions,
	SocialStart,
	SocialStartContext,
} from './social-types';

const notFound = () => new Response('Not Found', { status: 404 });

/**
 * The routes of a social sign-in for a BFF that keeps the API's session
 * token in its own cookie: `start` redirects to the provider with a flow
 * cookie (`HttpOnly`, `SameSite=Lax`, short-lived), `callback` hands the full
 * callback URL and that cookie to the app's `complete`, clears the cookie on
 * every outcome it lands (a `complete` that throws leaves it to expire) and
 * lands the outcome (on the outcome's own `returnTo`, else the `?next` `start`
 * checked and kept in the flow cookie): a session, the second-factor page or
 * the sign-in page with an error code. The GraphQL calls stay the app's.
 *
 * With `linkStart`, `link` starts the same flow for a signed-in user to attach
 * a provider: `complete` is told the `kind`, and a `linked` outcome (or an
 * error) lands on the outcome's `returnTo`, else the kept one when not `/`,
 * else `paths.linked`, with `?social=linked` (or `?error=<code>`).
 *
 * @example
 * export const social = socialRoutes({
 * 	providers: ['google', 'github'],
 * 	flowCookie: { secure: !import.meta.env.DEV },
 * 	start: (provider, { returnTo }) => api.socialSignInStart({ provider, returnTo }),
 * 	linkStart: (provider, { returnTo }) => api.socialLinkStart({ provider, returnTo }),
 * 	complete: (input, { kind }) => kind === 'link' ? api.socialLink(input) : api.socialSignInComplete(input),
 * 	cookies,
 * });
 * // routes/auth.$provider.tsx:          export const loader = social.start;
 * // routes/auth.$provider.link.tsx:     export const loader = social.link;
 * // routes/auth.$provider.callback.tsx: export const loader = social.callback;
 */
export function socialRoutes<C = unknown, P extends string = string>(
	options: SocialRoutesOptions<C, P>,
): SocialRoutes<C> {
	const path = (key: 'secondFactor' | 'signIn' | 'base', fallback: string) =>
		sitePath(options.paths?.[key] ?? fallback, {
			label: `socialRoutes(): paths.${key}`,
		});
	const base = path('base', '/auth');
	const { name, seconds, secure } = flowCookieOf(options.flowCookie);
	const land: LandContext = {
		cookies: options.cookies,
		secondFactor: path('secondFactor', '/sign-in/second-factor'),
		signIn: path('signIn', '/sign-in'),
		linked: options.paths?.linked
			? sitePath(options.paths.linked, {
					label: 'socialRoutes(): paths.linked',
				})
			: undefined,
		errorParam: options.errorParam ?? 'error',
		socialParam: options.socialParam ?? 'social',
		invalid: options.invalidSessionCode ?? 'invalid_session',
		name,
		base,
		secure,
	};
	const providers = new Set<string>(options.providers);

	/** Starts either flow: checks the provider and `?next`, calls the app, keeps the flow cookie. */
	const begin = async (
		args: SocialArgs<C>,
		kind: FlowKind,
		call: SocialRoutesOptions<C, P>['start'] | undefined,
	) => {
		const provider = args.params.provider;
		if (provider === undefined || !providers.has(provider) || !call) {
			throw notFound();
		}
		const returnTo = safeNext(
			new URL(args.request.url).searchParams.get('next'),
		);
		const { request, context } = args;
		// A top-level GET from another site carries the Lax session cookie: the
		// link, which changes an account, is not started for it. `isCrossSite`
		// refuses any `Sec-Fetch-Site` but `same-origin` and `none`. A missing or
		// empty header counts as absent: the guard cannot tell, the link goes on.
		if (kind === 'link' && isCrossSite(request)) {
			return linkRefused(
				land,
				returnTo,
				options.crossSiteCode ?? 'social_cross_site',
			);
		}
		const started = await call(provider as P, { request, context, returnTo });
		const keep = serializeCookie(name, packFlow(started.flow, returnTo, kind), {
			maxAge: seconds,
			path: base,
			secure,
		});
		return found(started.url, [keep]);
	};

	return {
		flowCookieName: name,
		start: (args) => begin(args, 'signIn', options.start),
		link: (args) => begin(args, 'link', options.linkStart),
		async callback(args) {
			const provider = args.params.provider;
			if (provider === undefined || !providers.has(provider)) throw notFound();
			const raw = readCookie(args.request, name);
			if (raw === null) {
				return signInFailed(land, options.missingFlowCode ?? 'flow_missing');
			}
			const { flow, returnTo, kind } = unpackFlow(raw);
			const outcome = await options.complete(
				{ provider: provider as P, callbackUrl: args.request.url, flow },
				{ request: args.request, context: args.context, returnTo, kind },
			);
			return (kind === 'link' ? landLink : landOutcome)(
				land,
				outcome,
				returnTo,
			);
		},
	};
}
