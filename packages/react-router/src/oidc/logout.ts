import type { OidcContext } from './context';
import { OidcError } from './errors';
import { revokeTokens } from './revoke';
import { revocationTime } from './session-limit';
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
		// Asked last, so that only a revocation that would be made is counted.
		const timeoutMs = options.sessionLimit
			? await revocationTime(
					ctx,
					options.sessionLimit,
					opened.refreshToken ?? opened.accessToken,
					budgetMs,
					report,
				)
			: budgetMs;
		if (timeoutMs !== undefined) {
			await revokeTokens({
				fetcher: ctx.fetcher,
				client: ctx.client,
				endpoint: document.revocation_endpoint,
				stored: opened,
				signing: ctx.signing,
				timeoutMs,
				report,
			});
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
