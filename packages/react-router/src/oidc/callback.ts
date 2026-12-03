import { safeNext } from '../session/model/safe-next';
import type { OidcContext } from './context';
import { OidcError } from './errors';
import { tokenRequest } from './flow';
import { sameText } from './seal';
import { type Flow, isFlow } from './stored';
import { commit, toStored } from './tokens';

type Failure = (
	code: ConstructorParameters<typeof OidcError>[0],
	message: string,
) => OidcError;

/** The challenge of the request, checked against what the issuer sent back. */
async function checkedFlow(
	ctx: OidcContext,
	request: Request,
	fail: Failure,
	onFlow: (flow: Flow) => void,
): Promise<{ flow: Flow; code: string }> {
	const url = new URL(request.url);
	const sealed = ctx.cookies.challengeOf(request);
	const flow = sealed ? await ctx.flowSeal.open(sealed) : null;
	if (!isFlow(flow)) {
		throw fail(
			'missing-challenge',
			'The sign-in challenge cookie is missing or unreadable (a second tab, an expired page or a blocked cookie).',
		);
	}
	onFlow(flow);
	if (flow.exp <= ctx.now()) {
		throw fail('challenge-expired', 'The sign-in took too long; start again.');
	}
	const returned = url.searchParams.get('state');
	if (returned === null || !sameText(returned, flow.state)) {
		throw fail(
			'state-mismatch',
			'The returned state is not the one this sign-in sent.',
		);
	}
	const failure = url.searchParams.get('error');
	if (failure) {
		const description = url.searchParams.get('error_description');
		throw fail(
			'provider-error',
			`The issuer refused: ${failure}${description ? ` (${description})` : ''}.`,
		);
	}
	const claimedIssuer = url.searchParams.get('iss');
	if (claimedIssuer !== null && claimedIssuer !== ctx.issuer) {
		throw fail('issuer-mismatch', 'The callback names another issuer.');
	}
	const code = url.searchParams.get('code');
	if (!code) throw fail('missing-code', 'The callback carries no code.');
	return { flow, code };
}

/** `OidcClient.callback`: state, code exchange, id token, token cookie, redirect to `next`. */
export async function callback(
	ctx: OidcContext,
	request: Request,
): Promise<Response> {
	const cleared = () => {
		const headers = new Headers();
		headers.append('Set-Cookie', ctx.cookies.destroyChallenge());
		return headers;
	};
	// A step-up that fails sends the visitor back where they were, still signed in.
	let back: string | undefined;
	const fail: Failure = (code, message) => {
		const error = new OidcError(code, message, cleared());
		error.next = back;
		return error;
	};
	const { flow, code } = await checkedFlow(ctx, request, fail, (opened) => {
		back = opened.acr ? opened.next : undefined;
	});
	try {
		const document = await ctx.issuerApi.discover();
		const answer = await tokenRequest(
			ctx.fetcher,
			document.token_endpoint,
			ctx.client,
			{
				...ctx.extraTokenParams,
				grant_type: 'authorization_code',
				code,
				redirect_uri: ctx.redirectUri,
				code_verifier: flow.verifier,
			},
			'token-exchange-failed',
			ctx.signing(flow.dpop),
		);
		const { stored, claims } = await toStored(
			ctx,
			answer,
			flow.nonce,
			undefined,
			flow.dpop,
		);
		const acr = claims['acr'];
		if (flow.acr && !(typeof acr === 'string' && flow.acr.includes(acr))) {
			throw new OidcError(
				'acr-mismatch',
				`The id token's acr ${JSON.stringify(acr ?? null)} is not one of the requested ${JSON.stringify(flow.acr)}.`,
			);
		}
		if (flow.sub !== undefined && claims.sub !== flow.sub) {
			throw new OidcError(
				'subject-mismatch',
				'The step-up signed in another user than the one who asked for it.',
			);
		}
		const headers = cleared();
		await commit(ctx, headers, stored);
		headers.set('Location', safeNext(flow.next));
		headers.set('Cache-Control', 'no-store');
		return new Response(null, { status: 302, headers });
	} catch (error) {
		if (error instanceof OidcError) {
			error.next ??= back;
			for (const value of cleared().getSetCookie()) {
				error.headers.append('Set-Cookie', value);
			}
		}
		throw error;
	}
}
