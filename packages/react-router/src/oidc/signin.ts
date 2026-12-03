import { safeNext } from '../session/model/safe-next';
import { CHALLENGE_SECONDS, type OidcContext } from './context';
import { dpopThumbprint, generateDpopKey } from './dpop';
import { OidcError } from './errors';
import { pushRequest } from './flow';
import { randomToken, s256 } from './seal';
import { oidcUser } from './session';
import type { Flow } from './stored';
import type { OidcSignInOptions } from './types';

/** `OidcClient.signIn`: a redirect to the issuer, the challenge sealed in its cookie. */
export async function signIn(
	ctx: OidcContext,
	request: Request,
	options: OidcSignInOptions = {},
): Promise<Response> {
	const { clientId, now } = ctx;
	const document = await ctx.issuerApi.discover();
	const url = new URL(request.url);
	const acr = (options.acrValues ?? []).filter((value) => value !== '');
	const flow: Flow = {
		state: randomToken(),
		nonce: randomToken(),
		verifier: randomToken(48),
		next: safeNext(url.searchParams.get('next')),
		exp: now() + CHALLENGE_SECONDS * 1000,
		...(acr.length > 0 && {
			acr,
			sub: (await oidcUser(ctx, request))?.claims.sub,
		}),
		dpop: ctx.dpopAlg ? await generateDpopKey(ctx.dpopAlg) : undefined,
	};
	const authRequest: Record<string, string> = {
		...ctx.options.authorizationParams,
		response_type: 'code',
		client_id: clientId,
		redirect_uri: ctx.redirectUri,
		scope: ctx.scopes.join(' '),
		state: flow.state,
		nonce: flow.nonce,
		code_challenge: await s256(flow.verifier),
		code_challenge_method: 'S256',
		...(flow.dpop && { dpop_jkt: await dpopThumbprint(flow.dpop) }),
		...(acr.length > 0 && { acr_values: acr.join(' ') }),
		...(options.prompt && { prompt: options.prompt }),
	};
	const endpoint = document.pushed_authorization_request_endpoint;
	const push =
		ctx.par === 'always' ||
		(ctx.par === 'auto' &&
			document.require_pushed_authorization_requests === true);
	const target = new URL(document.authorization_endpoint);
	if (push) {
		if (!endpoint) {
			throw new OidcError(
				'par-failed',
				'Pushed authorization requests are required but the issuer publishes no pushed_authorization_request_endpoint.',
			);
		}
		const requestUri = await pushRequest(
			ctx.fetcher,
			endpoint,
			ctx.client,
			authRequest,
			ctx.signing(flow.dpop),
		);
		target.searchParams.set('client_id', clientId);
		target.searchParams.set('request_uri', requestUri);
	} else {
		for (const [key, value] of Object.entries(authRequest)) {
			target.searchParams.set(key, value);
		}
	}
	const headers = new Headers({ 'Cache-Control': 'no-store' });
	headers.append(
		'Set-Cookie',
		ctx.cookies.commitChallenge(await ctx.flowSeal.seal(flow), null, now()),
	);
	headers.set('Location', target.toString());
	return new Response(null, { status: 302, headers });
}
