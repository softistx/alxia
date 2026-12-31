import type { OidcContext } from './context';
import { OidcError } from './errors';
import { revokeTokens } from './revoke';
import { limitKey, revocationTime } from './session-limit';
import { isStored } from './stored';

/** `OidcClient.logout`: revokes the tokens (when on), clears the cookie, redirects to the issuer or home. */
export async function logout(
	ctx: OidcContext,
	request: Request,
): Promise<Response> {
	const { options } = ctx;
	const report = (error: OidcError): void => {
		try {
			options.onRevokeError?.(error);
		} catch {
			// A failing hook never blocks the logout.
		}
	};
	const headers = new Headers({ 'Cache-Control': 'no-store' });
	headers.append('Set-Cookie', ctx.cookies.destroy());
	const sealed = ctx.cookies.token(request);
	const opened = sealed ? await ctx.tokenSeal.open(sealed) : null;
	const document = await ctx.issuerApi.discover().catch((cause) => {
		if (options.revokeOnLogout) {
			report(
				new OidcError(
					'discovery-failed',
					'Discovery failed at logout, so the tokens were not revoked.',
					undefined,
					{ cause },
				),
			);
		}
		return null;
	});
	if (
		options.revokeOnLogout &&
		document?.revocation_endpoint &&
		isStored(opened)
	) {
		const budgetMs = options.revokeTimeoutMs ?? 3000;
		const limit = options.sessionLimit;
		// Both tokens: without rotation, one refresh token outlives its access tokens.
		const pair = limit
			? await limitKey(ctx, opened.refreshToken ?? null, opened.accessToken)
			: undefined;
		// A copy of a cookie already signed out has nothing left to revoke.
		if (!(pair && ctx.revoked.get(pair))) {
			// Asked last, so that only a revocation that would be made is counted.
			const timeoutMs = limit
				? await revocationTime(
						ctx,
						limit,
						opened.refreshToken ?? opened.accessToken,
						budgetMs,
						report,
					)
				: budgetMs;
			if (timeoutMs !== undefined) {
				const done = await revokeTokens({
					fetcher: ctx.fetcher,
					client: ctx.client,
					endpoint: document.revocation_endpoint,
					stored: opened,
					signing: ctx.signing,
					timeoutMs,
					report,
				});
				if (pair && done) ctx.revoked.set(pair, true);
			}
		}
	}
	const endpoint = document?.end_session_endpoint;
	if (!endpoint) {
		headers.set('Location', options.postLogoutRedirectUri ?? '/');
		return new Response(null, { status: 302, headers });
	}
	const target = new URL(endpoint);
	if (isStored(opened))
		target.searchParams.set('id_token_hint', opened.idToken);
	target.searchParams.set('client_id', ctx.clientId);
	if (options.postLogoutRedirectUri) {
		target.searchParams.set(
			'post_logout_redirect_uri',
			options.postLogoutRedirectUri,
		);
	}
	headers.set('Location', target.toString());
	return new Response(null, { status: 302, headers });
}
