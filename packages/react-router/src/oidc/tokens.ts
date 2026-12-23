import type { JWTPayload } from 'jose';
import type { OidcContext } from './context';
import type { DpopKey } from './dpop';
import { OidcError } from './errors';
import { decodeJwt, type PreparedIssuer, type TokenResponse } from './flow';
import type { Stored } from './stored';

/** The tokens of a token endpoint answer, as the session keeps them, with the id token's claims. */
export async function toStored(
	ctx: OidcContext,
	response: TokenResponse,
	nonce: string | undefined,
	previous?: Stored,
	key?: DpopKey,
	prepared?: PreparedIssuer,
): Promise<{ stored: Stored; claims: JWTPayload }> {
	const { now } = ctx;
	// Only a token the issuer says is DPoP-bound keeps the key.
	const dpop =
		key &&
		(String(response.token_type).toLowerCase() === 'dpop' ||
			(previous?.dpop !== undefined && response.token_type === undefined))
			? key
			: undefined;
	if (!response.id_token && previous) {
		// A refresh may omit the id token (OIDC Core 12.2): keep the one verified
		// at sign-in, in the sealed cookie, though it has expired since.
		const kept = decodeJwt(previous.idToken);
		return {
			claims: kept,
			stored: {
				idToken: previous.idToken,
				dpop,
				accessToken: response.access_token,
				refreshToken: response.refresh_token ?? previous.refreshToken,
				expiresAt:
					typeof response.expires_in === 'number'
						? now() + response.expires_in * 1000
						: now() + 300_000,
			},
		};
	}
	const idToken = response.id_token;
	if (!idToken) {
		throw new OidcError(
			'invalid-id-token',
			'The token endpoint sent no id token.',
		);
	}
	const claims = await ctx.issuerApi.verifyIdToken(
		idToken,
		ctx.clientId,
		nonce,
		prepared,
	);
	if (previous && decodeJwt(previous.idToken).sub !== claims.sub) {
		throw new OidcError('invalid-id-token', 'A refresh changed the user.');
	}
	const expiresAt =
		typeof response.expires_in === 'number'
			? now() + response.expires_in * 1000
			: (claims['exp'] ?? 0) * 1000;
	return {
		claims,
		stored: {
			idToken,
			dpop,
			accessToken: response.access_token,
			refreshToken: response.refresh_token ?? previous?.refreshToken,
			expiresAt,
		},
	};
}

/** Seals `stored` into the token cookie and appends it to `headers`. */
export async function commit(
	ctx: OidcContext,
	headers: Headers,
	stored: Stored,
): Promise<void> {
	const { now } = ctx;
	const lifetime = stored.refreshToken
		? ctx.sessionSeconds
		: Math.max(0, (stored.expiresAt - now()) / 1000);
	const cookie = ctx.cookies.commit(
		await ctx.tokenSeal.seal(stored),
		new Date(now() + lifetime * 1000),
		now(),
	);
	// A browser silently drops a cookie over 4096 bytes: fail loudly instead.
	if (cookie.length > 4096) {
		throw new OidcError(
			'token-cookie-too-large',
			`The token cookie is ${cookie.length} bytes, over the 4096 a browser keeps. Ask the issuer for fewer claims or a shorter access token.`,
		);
	}
	headers.append('Set-Cookie', cookie);
}
