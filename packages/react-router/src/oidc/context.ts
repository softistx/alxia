import { type SessionCookies, sessionCookies } from '../session/cookies';
import { deadlined } from './deadline';
import { type DpopKey, type NonceMemory, nonceMemory } from './dpop';
import type { OidcError } from './errors';
import { type DpopSigning, type Fetcher, issuerClient } from './flow';
import { sealer } from './seal';
import { type SpentMemory, spentMemory } from './spent';
import type { Stored } from './stored';
import type { OidcOptions, OidcUser } from './types';

const DEFAULT_ALGORITHMS = ['RS256', 'PS256', 'ES256', 'EdDSA'];
export const CHALLENGE_SECONDS = 600;
const MAX_TIMER_MS = 2_147_483_647;

/** What every concern of the client reads: the options resolved once, and the state they share. */
export interface OidcContext {
	readonly options: OidcOptions;
	readonly issuer: string;
	readonly clientId: string;
	readonly redirectUri: string;
	readonly signInPath: string;
	readonly sessionSeconds: number;
	readonly refreshSkewSeconds: number;
	readonly refreshFlightMs: number;
	/** The deadline of a call to the issuer, and of the session limit of a refresh. */
	readonly issuerTimeoutMs: number;
	readonly scopes: readonly string[];
	/** The token request's extra parameters, without the client's credentials. */
	readonly extraTokenParams: Readonly<Record<string, string>>;
	readonly now: () => number;
	readonly cookies: SessionCookies;
	readonly flowSeal: ReturnType<typeof sealer>;
	readonly tokenSeal: ReturnType<typeof sealer>;
	readonly issuerApi: ReturnType<typeof issuerClient>;
	readonly fetcher: Fetcher;
	/** `fetcher` with `issuerTimeoutMs`, for discovery, the keys, the token and PAR endpoints. */
	readonly issuerFetcher: Fetcher;
	readonly client: {
		readonly id: string;
		readonly secret: string | undefined;
	};
	readonly par: 'auto' | 'always' | 'never';
	readonly dpopAlg: 'ES256' | 'EdDSA' | undefined;
	readonly nonces: NonceMemory;
	readonly signing: (key: DpopKey | undefined) => DpopSigning | undefined;
	/** Refreshes in flight (or just done), by refresh token. */
	readonly flights: Map<string, Promise<Stored>>;
	/** With a `sessionLimit`: the refresh tokens the issuer refused, by their key. */
	readonly refused: SpentMemory<OidcError>;
	/** With a `sessionLimit`: the token pairs already revoked, by their key. */
	readonly revoked: SpentMemory<true>;
	/** The tokens behind each user this client returned. */
	readonly stores: WeakMap<OidcUser, Stored>;
}

function checkRequired(options: OidcOptions): void {
	for (const [label, value] of [
		['issuer', options.issuer],
		['clientId', options.clientId],
		['redirectUri', options.redirectUri],
	] as const) {
		if (!value) throw new TypeError(`oidcClient(): ${label} is required.`);
	}
	const { secret } = options;
	if (typeof secret !== 'string' || secret.length < 32) {
		throw new TypeError(
			'oidcClient(): secret must be a string of at least 32 characters.',
		);
	}
}

function checkTuning(
	options: OidcOptions,
	par: string,
	dpopAlg: string | undefined,
	refreshFlightMs: number,
	issuerTimeoutMs: number,
): void {
	if (!(issuerTimeoutMs > 0 && issuerTimeoutMs <= MAX_TIMER_MS)) {
		throw new TypeError(
			'oidcClient(): issuerTimeoutMs must be a number of milliseconds, above 0 and up to 2147483647.',
		);
	}
	if (!['auto', 'always', 'never'].includes(par)) {
		throw new TypeError(
			"oidcClient(): par must be 'auto', 'always' or 'never'.",
		);
	}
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
}

/** Validates the options and resolves them once. Throws `TypeError` on a bad option. */
export function createContext(options: OidcOptions): OidcContext {
	checkRequired(options);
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
		issuerTimeoutMs = 10_000,
	} = options;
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
	const fetcher: Fetcher =
		options.fetch ?? ((input, init) => fetch(input, init));
	const par = options.par ?? 'auto';
	const dpopAlg = options.dpop ? (options.dpop.alg ?? 'ES256') : undefined;
	checkTuning(options, par, dpopAlg, refreshFlightMs, issuerTimeoutMs);
	const issuerFetcher = deadlined(fetcher, issuerTimeoutMs);
	const issuerApi = issuerClient({
		issuer,
		fetch: issuerFetcher,
		now,
		algorithms: [...(options.algorithms ?? DEFAULT_ALGORITHMS)],
		clockToleranceSeconds,
	});
	const nonces = nonceMemory();
	// As long as a session cookie: a copy replayed later costs one call again.
	const memory = { now, ttlMs: sessionSeconds * 1000 };
	return {
		options,
		issuer,
		clientId,
		redirectUri,
		signInPath,
		sessionSeconds,
		refreshSkewSeconds,
		refreshFlightMs,
		issuerTimeoutMs,
		scopes,
		extraTokenParams,
		now,
		cookies,
		flowSeal,
		tokenSeal,
		issuerApi,
		fetcher,
		issuerFetcher,
		client: { id: clientId, secret: clientSecret },
		par,
		dpopAlg,
		nonces,
		signing: (key) => (key ? { key, nonces, now } : undefined),
		flights: new Map(),
		refused: spentMemory(memory),
		revoked: spentMemory(memory),
		stores: new WeakMap(),
	};
}
