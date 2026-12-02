import {
	createJwt,
	type JwksJwt,
	type JwksOptions,
	type Verifier,
} from '@softistx/alxia-jwt';
import { type DpopOptions, resolveDpop } from './dpop';
import { type ClavixGuard, guard } from './guard';
import {
	type IssuerRules,
	listIssuers,
	normaliseDomain,
	resolveIssuer,
} from './issuers';
import { Lru } from './lru';
import { principalSchema } from './principal';
import { type ClavixSocket, type ClavixSocketOptions, socket } from './socket';
import { unverifiedIssuer } from './unverified-issuer';

export interface ClavixOptions
	extends Pick<
		JwksOptions,
		| 'audience'
		| 'cacheMs'
		| 'staleMs'
		| 'refetchMs'
		| 'timeoutMs'
		| 'clockTolerance'
		| 'algorithms'
	> {
	/**
	 * The deployment's domain: an issuer `https://<tenant>.<domain>` is
	 * allowed, with exactly one DNS label in front of it.
	 */
	readonly domain?: string;
	/**
	 * Issuers allowed beside the pattern (custom domains, a test issuer): a
	 * list, or `{ issuer: tenant }` to name the tenant each one stands for.
	 * Compared byte for byte.
	 */
	readonly issuers?: readonly string[] | Readonly<Record<string, string>>;
	/** The API's identifier, which a token's `aud` must contain. */
	readonly audience: string;
	/**
	 * Issuers whose keys are kept at once, once a token from them has
	 * verified; the least recently used is dropped past it. 100 by default.
	 * `warm` issuers are not counted.
	 */
	readonly maxIssuers?: number;
	/**
	 * Issuers met but not yet proven, kept in a small cache of their own: one
	 * moves to the `maxIssuers` cache only when a token from it verifies, so
	 * forged issuers can only push each other out. `min(maxIssuers, 16)` by
	 * default.
	 */
	readonly probation?: number;
	/**
	 * Issuers whose keys `ready` waits for, each allowed by the same rules as
	 * a token's issuer (a TypeError otherwise). They are pinned: never
	 * evicted, and not counted against `maxIssuers`. Left out, `ready` is
	 * always ready.
	 */
	readonly warm?: readonly string[];
	/**
	 * Verifies the DPoP proof of sender-constrained tokens (RFC 9449) and
	 * accepts the `DPoP` scheme. Left out, a token bound to a key (`cnf.jkt`)
	 * is refused outright, as a bearer or as `DPoP`.
	 */
	readonly dpop?: DpopOptions;
}

export interface ClavixVerifier extends Verifier {
	/**
	 * The tenant of an issuer the options allow: the slug of a pattern issuer,
	 * the mapped name of a listed one. `undefined` for a refused issuer, and
	 * for a listed issuer given without a tenant.
	 */
	tenantOf(issuer: string): string | undefined;
	/**
	 * A readiness check for `health({ checks: { clavix: auth.ready } })`:
	 * resolves `true` once the keys of every `warm` issuer are loaded (a set
	 * within `cacheMs`, or stale within `staleMs`), `false` otherwise, and
	 * never throws. With no `warm` issuer it is always `true`: keys are then
	 * fetched on a tenant's first token, and a probe cannot wait for tenants
	 * it does not know.
	 */
	ready(): Promise<boolean>;
	/**
	 * A guard, as `@softistx/alxia-jwt`'s `bearer()` (same 401s and cookie mode): the
	 * routes after it read a `ClavixPrincipal` as `user`. A token whose claims
	 * are malformed (no `sub`, `iss` or `client_id`, a bad `scope`, `roles`,
	 * `permissions` or `cnf`) is a 401 `malformed`, refused by the RFC 9068
	 * profile before the principal is built; reason `claims` is only for a
	 * listed issuer with no tenant (give `{ issuer: tenant }`).
	 */
	bearer(options?: {
		/** Reads the token from this cookie when no `Authorization` header carries one. */
		readonly cookie?: string;
	}): ClavixGuard;
	/**
	 * The WebSocket path: authenticates a connection at its `connection_init`
	 * (a `Bearer` or `DPoP` token, and the proof of a bound one, in the
	 * payload) or by the handshake's headers, as a graxia plugin for
	 * `graphql(app, { ws: true, plugins: [auth.socket().plugin] })`. A refused
	 * connection is closed with 4401, a socket past its token or closed by
	 * the app with 4403.
	 */
	socket(options?: ClavixSocketOptions): ClavixSocket;
}

/** The options handed on to `createJwt`: nothing else of `options` reaches it. */
const PASSTHROUGH = [
	'audience',
	'cacheMs',
	'staleMs',
	'refetchMs',
	'timeoutMs',
	'clockTolerance',
	'algorithms',
] as const;

/** The defined `keys` of `source`, typed as such. */
function pick<T extends object, K extends keyof T>(
	source: T,
	keys: readonly K[],
): Pick<T, K> {
	const picked: Partial<Pick<T, K>> = {};
	for (const key of keys) {
		if (source[key] !== undefined) picked[key] = source[key];
	}
	return picked as Pick<T, K>;
}

/** The rules that say which issuers a verifier trusts, from its options (a TypeError when they give none). */
function issuerRules(options: ClavixOptions): IssuerRules {
	if (options.domain === undefined && options.issuers === undefined) {
		throw new TypeError('clavix: give domain, issuers, or both');
	}
	if (typeof options.audience !== 'string' || options.audience === '') {
		throw new TypeError('clavix: audience is required');
	}
	const listed = listIssuers(options.issuers ?? []);
	if (options.domain === undefined && listed.size === 0) {
		throw new TypeError('clavix: give domain, issuers, or both');
	}
	return {
		domain:
			options.domain === undefined
				? undefined
				: normaliseDomain(options.domain),
		listed,
	};
}

/** A positive integer option, or its default. */
function count(name: string, value: number | undefined, fallback: number) {
	const n = value ?? fallback;
	if (!Number.isInteger(n) || n < 1) {
		throw new TypeError(`clavix: ${name} must be a positive integer`);
	}
	return n;
}

/**
 * A verifier of the access tokens Clavix issues, for any tenant: a token is
 * checked with the keys of its own issuer, but only an issuer the options
 * allow is ever fetched from.
 *
 * ```ts
 * const verifier = clavix({ domain: 'clavix.example', audience: 'https://api.example' });
 * const result = await verifier.verify(token);
 * ```
 */
export function clavix(options: ClavixOptions): ClavixVerifier {
	const rules = issuerRules(options);
	const max = count('maxIssuers', options.maxIssuers, 100);
	const probationSize = count(
		'probation',
		options.probation,
		Math.min(max, 16),
	);
	const passthrough = pick(options, PASSTHROUGH);
	const create = (issuer: string): JwksJwt =>
		createJwt({ ...passthrough, discovery: issuer, profile: 'rfc9068' });

	// Pinned: never evicted, not counted in `max`.
	const pinned = new Map<string, JwksJwt>();
	for (const issuer of options.warm ?? []) {
		if (resolveIssuer(rules, issuer) === undefined) {
			throw new TypeError(`clavix: warm issuer ${issuer} is not allowed`);
		}
		pinned.set(issuer, create(issuer));
	}
	// Proven issuers, then issuers met but not yet proven by a verified token.
	const proven = new Lru<JwksJwt>(max);
	const probation = new Lru<JwksJwt>(probationSize);
	const verifierOf = (issuer: string): JwksJwt => {
		const known = pinned.get(issuer) ?? proven.get(issuer);
		if (known !== undefined) return known;
		let verifier = probation.get(issuer);
		if (verifier === undefined) {
			verifier = create(issuer);
			probation.set(issuer, verifier);
		}
		return verifier;
	};
	const tenantOf = (issuer: string) => resolveIssuer(rules, issuer)?.tenant;
	const schema = principalSchema(tenantOf);
	const dpop =
		options.dpop === undefined ? undefined : resolveDpop(options.dpop);

	const self: ClavixVerifier = {
		tenantOf,
		ready: async () =>
			(await Promise.all([...pinned.values()].map((v) => v.ready()))).every(
				Boolean,
			),
		bearer: (guardOptions) =>
			guard({ jwt: self, schema, dpop, cookie: guardOptions?.cookie }),
		socket: (socketOptions) =>
			socket({ jwt: self, schema, dpop }, socketOptions),
		async verify(token) {
			const issuer = unverifiedIssuer(token);
			if (issuer === undefined) return { ok: false, reason: 'malformed' };
			if (resolveIssuer(rules, issuer) === undefined) {
				return { ok: false, reason: 'issuer' };
			}
			const verifier = verifierOf(issuer);
			const result = await verifier.verify(token);
			// one verified token proves the issuer: it leaves probation
			if (result.ok && probation.get(issuer) === verifier) {
				probation.delete(issuer);
				proven.set(issuer, verifier);
			}
			return result;
		},
	};
	return self;
}
