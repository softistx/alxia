import type { JWTPayload } from 'jose';
import { redirect } from 'react-router';
import { sessionCookies } from '../session/cookies';
import { safeNext } from '../session/model/safe-next';
import {
	type DpopAlgorithm,
	type DpopBinding,
	type DpopKey,
	dpopBinding,
	dpopThumbprint,
	generateDpopKey,
	nonceMemory,
} from './dpop';
import { OidcError } from './errors';
import {
	decodeJwt,
	type Fetcher,
	issuerClient,
	pushRequest,
	type TokenResponse,
	tokenRequest,
} from './flow';
import { revokeTokens } from './revoke';
import { randomToken, s256, sameText, sealer } from './seal';

/** What `oidcClient` takes. */
export interface OidcOptions {
	/** The issuer's identifier, exactly as its discovery document names it (no trailing slash needed). */
	readonly issuer: string;
	readonly clientId: string;
	/** The secret of a confidential client, sent as `client_secret_basic`. Omit it for a public client. */
	readonly clientSecret?: string | undefined;
	/** The absolute URL of the route that calls `callback`; registered with the issuer. */
	readonly redirectUri: string;
	/** `['openid', 'profile', 'email']` by default; `openid` is always sent. Add `offline_access` for a refresh token. */
	readonly scopes?: readonly string[] | undefined;
	/** Seals the cookies (AES-256-GCM): at least 32 characters, from the environment, never committed. Changing it signs everyone out. */
	readonly secret: string;
	/** The base name of the cookies, e.g. `'my-app_oidc'`; `__Host-` is added when `secure`. */
	readonly name: string;
	/** The app is served over HTTPS. Required, never read from the environment: pass `!import.meta.env.DEV`. */
	readonly secure: boolean;
	/** The route that starts the sign-in (it calls `signIn`). `'/sign-in'` by default. */
	readonly signInPath?: string | undefined;
	/** Where the issuer sends the browser after `logout`; it must be registered with the issuer. */
	readonly postLogoutRedirectUri?: string | undefined;
	/** How long the token cookie lives when there is a refresh token. 30 days by default; otherwise it ends with the access token. */
	readonly sessionSeconds?: number | undefined;
	/** Refresh when the access token ends within this many seconds. 60 by default. */
	readonly refreshSkewSeconds?: number | undefined;
	/** How long, in ms, parallel refreshes with one refresh token share one flight, so a rotating issuer sees it once. 10000 by default; from 0 to 2147483647, and well under the access token's lifetime. */
	readonly refreshFlightMs?: number | undefined;
	/** Clock difference accepted on `exp` and `iat`. 30 by default. */
	readonly clockToleranceSeconds?: number | undefined;
	/** Id token signature algorithms accepted. `RS256`, `PS256`, `ES256` and `EdDSA` by default. */
	readonly algorithms?: readonly string[] | undefined;
	/** Extra parameters of the authorization request, e.g. `{ prompt: 'login' }`. */
	readonly authorizationParams?: Readonly<Record<string, string>> | undefined;
	/**
	 * Extra parameters of the token request, sent on the code exchange and on every refresh,
	 * e.g. `{ resource: 'https://api.example' }` (RFC 8707). The parameters the flow owns
	 * (`grant_type`, `code`, `redirect_uri`, `code_verifier`, `refresh_token`, `scope`) win over these, and `client_id` and `client_secret` are ignored.
	 */
	readonly tokenParams?: Readonly<Record<string, string>> | undefined;
	/**
	 * Pushed authorization requests (RFC 9126): the authorization request is POSTed to the issuer's
	 * `pushed_authorization_request_endpoint` with the client's authentication, and the browser is
	 * redirected with `client_id` and `request_uri` alone.
	 * `'auto'` (default) pushes when discovery says `require_pushed_authorization_requests: true`;
	 * `'always'` pushes whatever discovery says (and fails with `par-failed` without an endpoint);
	 * `'never'` always sends the parameters in the redirect.
	 */
	readonly par?: 'auto' | 'always' | 'never' | undefined;
	/**
	 * Binds the tokens to a key with DPoP (RFC 9449). Off by default. A key pair per sign-in
	 * (`ES256` by default, or `EdDSA`) is made at `signIn` and kept in the sealed cookies with the
	 * session; the token endpoint (code and refresh) gets a proof, a `use_dpop_nonce` answer is
	 * retried once with the nonce sent, and `OidcUser.dpop` signs the proofs of calls to a resource.
	 */
	readonly dpop?: { readonly alg?: DpopAlgorithm | undefined } | undefined;
	/**
	 * Revoke the refresh token and the access token at `logout` (RFC 7009). Off by default.
	 * When on and discovery has a `revocation_endpoint`, `logout` POSTs the refresh token
	 * (`token_type_hint=refresh_token`) then the access token (`token_type_hint=access_token`),
	 * with the client's authentication and the DPoP proof of the token endpoint. A failure
	 * (network error, non-2xx) never blocks the logout: the cookie is cleared and the redirect
	 * sent, and the failure goes to `onRevokeError`.
	 */
	readonly revokeOnLogout?: boolean | undefined;
	/** The most `logout` waits for the revocations, in ms, both together. 3000 by default. A stalled endpoint is aborted and reported as `revoke-failed`; the sign-out goes on. */
	readonly revokeTimeoutMs?: number | undefined;
	/** Called with each revocation failure at `logout` (an `OidcError` with code `revoke-failed`, or `discovery-failed`). Nothing by default. */
	readonly onRevokeError?: ((error: OidcError) => void) | undefined;
	/** The `fetch` used for discovery, the keys and the token endpoint; global `fetch` by default. */
	readonly fetch?: Fetcher | undefined;
	/** The clock, in ms; `Date.now` by default. */
	readonly now?: (() => number) | undefined;
}

/** The signed-in user a loader reads. */
export interface OidcUser {
	/** The id token's claims. */
	readonly claims: JWTPayload;
	readonly accessToken: string;
	readonly idToken: string;
	/** When the access token ends, in ms. */
	readonly expiresAt: number;
	/** `Set-Cookie` when the tokens were refreshed, else empty: pass it with the loader's answer. */
	readonly headers: Headers;
	/** Signs the proofs of calls to a resource when the tokens are DPoP-bound (`dpop` option, and the issuer sent `token_type: DPoP`), else `null`. */
	readonly dpop: DpopBinding | null;
	/** The `fetch` the client was given (global `fetch` by default): `dpopFetch` sends a bearer call through it. */
	readonly fetch: Fetcher;
}

/** The relying party `oidcClient` returns. */
export interface OidcClient {
	/** The route action or loader that starts the sign-in: a redirect to the issuer. `?next=` is kept, through `safeNext`. */
	signIn(request: Request): Promise<Response>;
	/** The redirect route: checks state, exchanges the code, validates the id token, sets the token cookie and redirects to `next`. Throws `OidcError`. */
	callback(request: Request): Promise<Response>;
	/** The signed-in user (refreshed if due), or `null`. */
	oidcUser(request: Request): Promise<OidcUser | null>;
	/**
	 * Refreshes `user` from its own tokens (not the request's cookie, which a rotation
	 * leaves behind) when its access token ends within `refreshSkewSeconds`, and returns
	 * the new user, whose `headers` hold the `Set-Cookie` to send; `user` itself when
	 * nothing is due, or with `{ force: true }` always. A forced refresh inside the
	 * flight window of `refreshFlightMs` shares that flight's tokens; with no refresh
	 * token it returns `user` while its access token is valid. A refresh that fails
	 * throws `OidcError` (`refresh-failed`) when the access token has ended, else
	 * returns `user`. Only a user this client returned can be refreshed (else
	 * `TypeError`).
	 */
	refresh(
		user: OidcUser,
		options?: { readonly force?: boolean | undefined },
	): Promise<OidcUser>;
	/** Like `oidcUser`, but throws a redirect to the sign-in route (with a safe `next`) when there is none. */
	requireOidcUser(request: Request): Promise<OidcUser>;
	/** Clears the token cookie (after revoking the tokens with `revokeOnLogout`) and redirects to the issuer's `end_session_endpoint` (with `id_token_hint`), else to `postLogoutRedirectUri` or `/`. Call it from an action. */
	logout(request: Request): Promise<Response>;
	/** The cookie names as sent, prefixes included. */
	readonly names: { readonly session: string; readonly challenge: string };
}

interface Flow {
	readonly state: string;
	readonly nonce: string;
	readonly verifier: string;
	readonly next: string;
	readonly exp: number;
	readonly dpop?: DpopKey | undefined;
}

interface Stored {
	readonly idToken: string;
	readonly accessToken: string;
	readonly refreshToken?: string | undefined;
	readonly expiresAt: number;
	readonly dpop?: DpopKey | undefined;
}

const DEFAULT_ALGORITHMS = ['RS256', 'PS256', 'ES256', 'EdDSA'];
const CHALLENGE_SECONDS = 600;
const MAX_TIMER_MS = 2_147_483_647;

const isFlow = (value: unknown): value is Flow =>
	typeof value === 'object' &&
	value !== null &&
	['state', 'nonce', 'verifier', 'next'].every(
		(key) => typeof (value as Record<string, unknown>)[key] === 'string',
	) &&
	typeof (value as Record<string, unknown>)['exp'] === 'number' &&
	((value as Record<string, unknown>)['dpop'] === undefined ||
		isKey((value as Record<string, unknown>)['dpop']));

const isKey = (value: unknown): value is DpopKey =>
	typeof value === 'object' &&
	value !== null &&
	['ES256', 'EdDSA'].includes(
		(value as Record<string, unknown>)['alg'] as string,
	) &&
	typeof (value as Record<string, unknown>)['jwk'] === 'object';

const isStored = (value: unknown): value is Stored =>
	typeof value === 'object' &&
	value !== null &&
	typeof (value as Record<string, unknown>)['idToken'] === 'string' &&
	typeof (value as Record<string, unknown>)['accessToken'] === 'string' &&
	typeof (value as Record<string, unknown>)['expiresAt'] === 'number' &&
	((value as Record<string, unknown>)['dpop'] === undefined ||
		isKey((value as Record<string, unknown>)['dpop']));

/**
 * A BFF as the relying party of an external OpenID Connect issuer:
 * authorization code with PKCE (S256), state and nonce in a short-lived
 * `__Host-` challenge cookie, discovery (cached), the code exchange, the id
 * token validated against the issuer's keys (`jose`, an optional peer), the
 * tokens in a sealed `__Host-` cookie, a single-flight refresh and
 * RP-initiated logout.
 *
 * @example
 * export const oidc = oidcClient({
 *   issuer: 'https://id.example.com',
 *   clientId: 'my-app',
 *   clientSecret: process.env.OIDC_CLIENT_SECRET,
 *   redirectUri: 'https://app.example.com/auth/callback',
 *   scopes: ['openid', 'profile', 'email', 'offline_access'],
 *   secret: process.env.SESSION_SECRET!,
 *   name: 'my-app_oidc',
 *   secure: !import.meta.env.DEV,
 * });
 * // routes/auth.callback.ts: export const loader = ({ request }) => oidc.callback(request);
 * // any loader: const { claims, headers } = await oidc.requireOidcUser(request);
 */
export function oidcClient(options: OidcOptions): OidcClient {
	const {
		issuer,
		clientId,
		clientSecret,
		redirectUri,
		secret,
		signInPath = '/sign-in',
		sessionSeconds = 30 * 24 * 3600,
		refreshSkewSeconds = 60,
		refreshFlightMs = 10_000,
		clockToleranceSeconds = 30,
	} = options;
	for (const [label, value] of [
		['issuer', issuer],
		['clientId', clientId],
		['redirectUri', redirectUri],
	] as const) {
		if (!value) throw new TypeError(`oidcClient(): ${label} is required.`);
	}
	if (typeof secret !== 'string' || secret.length < 32) {
		throw new TypeError(
			'oidcClient(): secret must be a string of at least 32 characters.',
		);
	}
	// Client credentials travel by the client's authentication method, never as extras.
	const {
		client_id: _id,
		client_secret: _secret,
		...extraTokenParams
	} = options.tokenParams ?? {};
	const now = options.now ?? Date.now;
	const scopes = [
		...new Set(['openid', ...(options.scopes ?? ['profile', 'email'])]),
	];
	const cookies = sessionCookies({
		session: options.name,
		challenge: `${options.name}_flow`,
		challengePath: '/',
		challengeHostPrefix: true,
		challengeSeconds: CHALLENGE_SECONDS,
		secure: options.secure,
		sameSite: 'lax',
	});
	const flowSeal = sealer(secret, 'flow');
	const tokenSeal = sealer(secret, 'tokens');
	const issuerApi = issuerClient({
		issuer,
		fetch: options.fetch ?? ((input, init) => fetch(input, init)),
		now,
		algorithms: [...(options.algorithms ?? DEFAULT_ALGORITHMS)],
		clockToleranceSeconds,
	});
	const fetcher: Fetcher =
		options.fetch ?? ((input, init) => fetch(input, init));
	const client = { id: clientId, secret: clientSecret };
	const par = options.par ?? 'auto';
	if (!['auto', 'always', 'never'].includes(par)) {
		throw new TypeError(
			"oidcClient(): par must be 'auto', 'always' or 'never'.",
		);
	}
	const dpopAlg = options.dpop ? (options.dpop.alg ?? 'ES256') : undefined;
	if (dpopAlg !== undefined && !['ES256', 'EdDSA'].includes(dpopAlg)) {
		throw new TypeError("oidcClient(): dpop.alg must be 'ES256' or 'EdDSA'.");
	}
	if (
		options.revokeTimeoutMs !== undefined &&
		!(Number.isFinite(options.revokeTimeoutMs) && options.revokeTimeoutMs > 0)
	) {
		throw new TypeError(
			'oidcClient(): revokeTimeoutMs must be a positive finite number of milliseconds.',
		);
	}
	if (
		!(
			Number.isFinite(refreshFlightMs) &&
			refreshFlightMs >= 0 &&
			refreshFlightMs <= MAX_TIMER_MS
		)
	) {
		throw new TypeError(
			'oidcClient(): refreshFlightMs must be a finite number of milliseconds, from 0 to 2147483647.',
		);
	}
	const nonces = nonceMemory();
	const signing = (key: DpopKey | undefined) =>
		key ? { key, nonces, now } : undefined;

	const flights = new Map<string, Promise<Stored>>();

	const setCookie = (headers: Headers, value: string) =>
		headers.append('Set-Cookie', value);

	async function toStored(
		response: TokenResponse,
		nonce: string | undefined,
		previous?: Stored,
		key?: DpopKey,
	): Promise<{ stored: Stored; claims: JWTPayload }> {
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
		const claims = await issuerApi.verifyIdToken(idToken, clientId, nonce);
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

	async function commit(headers: Headers, stored: Stored): Promise<void> {
		const lifetime = stored.refreshToken
			? sessionSeconds
			: Math.max(0, (stored.expiresAt - now()) / 1000);
		const cookie = cookies.commit(
			await tokenSeal.seal(stored),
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
		setCookie(headers, cookie);
	}

	const toSignIn = (request: Request, headers: Headers): never => {
		const url = new URL(request.url);
		const next = safeNext(`${url.pathname}${url.search}`);
		const target = new URL(signInPath, url);
		target.searchParams.set('next', next);
		throw redirect(`${target.pathname}${target.search}`, { headers });
	};

	function refreshing(stored: Stored, key: string): Promise<Stored> {
		const flying = flights.get(key);
		if (flying) return flying;
		const flight = (async () => {
			const document = await issuerApi.discover();
			const answer = await tokenRequest(
				fetcher,
				document.token_endpoint,
				client,
				{
					...extraTokenParams,
					grant_type: 'refresh_token',
					refresh_token: key,
					scope: scopes.join(' '),
				},
				'refresh-failed',
				signing(stored.dpop),
			);
			return (await toStored(answer, undefined, stored, stored.dpop)).stored;
		})();
		flights.set(key, flight);
		// Rotation: parallel requests still carry the spent refresh token for a moment.
		const forget = () => {
			const timer = setTimeout(() => flights.delete(key), refreshFlightMs);
			// A pending forget never keeps the process alive.
			if (typeof timer === 'object') timer.unref();
		};
		flight.then(forget, () => flights.delete(key));
		return flight;
	}

	const stores = new WeakMap<OidcUser, Stored>();

	async function toUser(stored: Stored, headers: Headers): Promise<OidcUser> {
		const user: OidcUser = {
			claims: decodeJwt(stored.idToken),
			accessToken: stored.accessToken,
			idToken: stored.idToken,
			expiresAt: stored.expiresAt,
			headers,
			dpop: stored.dpop
				? dpopBinding({
						key: stored.dpop,
						thumbprint: await dpopThumbprint(stored.dpop),
						accessToken: stored.accessToken,
						nonces,
						fetch: fetcher,
						now,
					})
				: null,
			fetch: fetcher,
		};
		stores.set(user, stored);
		return user;
	}

	async function refresh(
		user: OidcUser,
		refreshOptions: { readonly force?: boolean | undefined } = {},
	): Promise<OidcUser> {
		const stored = stores.get(user);
		if (!stored) {
			throw new TypeError(
				'oidc.refresh(): the user was not returned by this client.',
			);
		}
		if (
			!refreshOptions.force &&
			stored.expiresAt - refreshSkewSeconds * 1000 > now()
		) {
			return user;
		}
		const headers = new Headers();
		try {
			if (!stored.refreshToken) throw new Error('no refresh token');
			const next = await refreshing(stored, stored.refreshToken);
			await commit(headers, next);
			return toUser(next, headers);
		} catch (cause) {
			// A transient failure keeps a still-valid access token going.
			if (stored.expiresAt > now()) return user;
			throw cause instanceof OidcError
				? cause
				: new OidcError('refresh-failed', 'The refresh failed.', undefined, {
						cause,
					});
		}
	}

	async function oidcUser(request: Request): Promise<OidcUser | null> {
		const headers = new Headers();
		const sealed = cookies.token(request);
		if (!sealed) return null;
		const opened = await tokenSeal.open(sealed);
		if (!isStored(opened)) {
			setCookie(headers, cookies.destroy());
			return null;
		}
		let stored: Stored = opened;
		if (stored.expiresAt - refreshSkewSeconds * 1000 <= now()) {
			try {
				if (!stored.refreshToken) throw new Error('no refresh token');
				stored = await refreshing(stored, stored.refreshToken);
				await commit(headers, stored);
			} catch {
				// A transient failure keeps a still-valid access token going.
				if (stored.expiresAt <= now()) return null;
			}
		}
		return toUser(stored, headers);
	}

	return {
		names: cookies.names,
		oidcUser,
		refresh,
		async requireOidcUser(request) {
			const user = await oidcUser(request);
			if (user) return user;
			const headers = new Headers();
			if (cookies.token(request)) setCookie(headers, cookies.destroy());
			return toSignIn(request, headers);
		},
		async signIn(request) {
			const document = await issuerApi.discover();
			const url = new URL(request.url);
			const flow: Flow = {
				state: randomToken(),
				nonce: randomToken(),
				verifier: randomToken(48),
				next: safeNext(url.searchParams.get('next')),
				exp: now() + CHALLENGE_SECONDS * 1000,
				dpop: dpopAlg ? await generateDpopKey(dpopAlg) : undefined,
			};
			const authRequest: Record<string, string> = {
				...options.authorizationParams,
				response_type: 'code',
				client_id: clientId,
				redirect_uri: redirectUri,
				scope: scopes.join(' '),
				state: flow.state,
				nonce: flow.nonce,
				code_challenge: await s256(flow.verifier),
				code_challenge_method: 'S256',
				...(flow.dpop && { dpop_jkt: await dpopThumbprint(flow.dpop) }),
			};
			const endpoint = document.pushed_authorization_request_endpoint;
			const push =
				par === 'always' ||
				(par === 'auto' &&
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
					fetcher,
					endpoint,
					client,
					authRequest,
					signing(flow.dpop),
				);
				target.searchParams.set('client_id', clientId);
				target.searchParams.set('request_uri', requestUri);
			} else {
				for (const [key, value] of Object.entries(authRequest)) {
					target.searchParams.set(key, value);
				}
			}
			const headers = new Headers({ 'Cache-Control': 'no-store' });
			setCookie(
				headers,
				cookies.commitChallenge(await flowSeal.seal(flow), null, now()),
			);
			headers.set('Location', target.toString());
			return new Response(null, { status: 302, headers });
		},
		async callback(request) {
			const cleared = () => {
				const headers = new Headers();
				setCookie(headers, cookies.destroyChallenge());
				return headers;
			};
			const fail = (
				code: ConstructorParameters<typeof OidcError>[0],
				message: string,
			) => new OidcError(code, message, cleared());
			const url = new URL(request.url);
			const sealed = cookies.challengeOf(request);
			const flow = sealed ? await flowSeal.open(sealed) : null;
			if (!isFlow(flow)) {
				throw fail(
					'missing-challenge',
					'The sign-in challenge cookie is missing or unreadable (a second tab, an expired page or a blocked cookie).',
				);
			}
			if (flow.exp <= now()) {
				throw fail(
					'challenge-expired',
					'The sign-in took too long; start again.',
				);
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
			if (claimedIssuer !== null && claimedIssuer !== issuer) {
				throw fail('issuer-mismatch', 'The callback names another issuer.');
			}
			const code = url.searchParams.get('code');
			if (!code) throw fail('missing-code', 'The callback carries no code.');
			try {
				const document = await issuerApi.discover();
				const answer = await tokenRequest(
					fetcher,
					document.token_endpoint,
					client,
					{
						...extraTokenParams,
						grant_type: 'authorization_code',
						code,
						redirect_uri: redirectUri,
						code_verifier: flow.verifier,
					},
					'token-exchange-failed',
					signing(flow.dpop),
				);
				const { stored } = await toStored(
					answer,
					flow.nonce,
					undefined,
					flow.dpop,
				);
				const headers = cleared();
				await commit(headers, stored);
				headers.set('Location', safeNext(flow.next));
				headers.set('Cache-Control', 'no-store');
				return new Response(null, { status: 302, headers });
			} catch (error) {
				if (error instanceof OidcError) {
					for (const value of cleared().getSetCookie()) {
						error.headers.append('Set-Cookie', value);
					}
				}
				throw error;
			}
		},
		async logout(request) {
			const report = (error: OidcError): void => {
				try {
					options.onRevokeError?.(error);
				} catch {
					// A failing hook never blocks the logout.
				}
			};
			const headers = new Headers({ 'Cache-Control': 'no-store' });
			setCookie(headers, cookies.destroy());
			const sealed = cookies.token(request);
			const opened = sealed ? await tokenSeal.open(sealed) : null;
			const document = await issuerApi.discover().catch((cause) => {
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
				await revokeTokens({
					fetcher,
					client,
					endpoint: document.revocation_endpoint,
					stored: opened,
					signing,
					timeoutMs: options.revokeTimeoutMs ?? 3000,
					report,
				});
			}
			const endpoint = document?.end_session_endpoint;
			if (!endpoint) {
				headers.set('Location', options.postLogoutRedirectUri ?? '/');
				return new Response(null, { status: 302, headers });
			}
			const target = new URL(endpoint);
			if (isStored(opened))
				target.searchParams.set('id_token_hint', opened.idToken);
			target.searchParams.set('client_id', clientId);
			if (options.postLogoutRedirectUri) {
				target.searchParams.set(
					'post_logout_redirect_uri',
					options.postLogoutRedirectUri,
				);
			}
			headers.set('Location', target.toString());
			return new Response(null, { status: 302, headers });
		},
	};
}
