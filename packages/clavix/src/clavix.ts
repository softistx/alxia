import type { StandardSchemaV1 } from '@alxia/core';
import {
	type Bearer,
	bearer,
	createJwt,
	type JwksJwt,
	type JwksOptions,
	type Verifier,
} from '@alxia/jwt';
import {
	type IssuerRules,
	listIssuers,
	normaliseDomain,
	resolveIssuer,
} from './issuers';
import { Lru } from './lru';
import { type ClavixPrincipal, principalSchema } from './principal';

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
	/** Issuers whose keys are kept at once; the least recently used is dropped past it. 100 by default. */
	readonly maxIssuers?: number;
	/**
	 * Issuers whose keys `ready` waits for, each allowed by the same rules as
	 * a token's issuer (a TypeError otherwise), at most `maxIssuers` of them.
	 * Left out, `ready` is always ready.
	 */
	readonly warm?: readonly string[];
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
	 * A guard, as `@alxia/jwt`'s `bearer()` (same 401s and cookie mode): the
	 * routes after it read a `ClavixPrincipal` as `user`. A token whose claims
	 * lack `sub`, `iss` or `client_id` is a 401 with reason `claims`.
	 */
	bearer(options?: {
		/** Reads the token from this cookie when no `Authorization` header carries one. */
		readonly cookie?: string;
	}): Bearer<StandardSchemaV1<unknown, ClavixPrincipal>>;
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

const isObject = (value: unknown): value is Record<string, unknown> =>
	value !== null && typeof value === 'object' && !Array.isArray(value);

/** The `iss` of a token's payload, read WITHOUT verifying anything: it only picks whose keys to verify with. */
function unverifiedIssuer(token: string): string | undefined {
	const parts = token.split('.');
	const payload = parts[1];
	if (parts.length !== 3 || payload === undefined) return undefined;
	if (!/^[A-Za-z0-9_-]+$/.test(payload)) return undefined;
	try {
		const claims: unknown = JSON.parse(
			new TextDecoder('utf-8', { fatal: true }).decode(
				Buffer.from(payload, 'base64url'),
			),
		);
		return isObject(claims) && typeof claims['iss'] === 'string'
			? claims['iss']
			: undefined;
	} catch {
		return undefined;
	}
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
	if (options.domain === undefined && options.issuers === undefined) {
		throw new TypeError('clavix: give domain, issuers, or both');
	}
	if (typeof options.audience !== 'string' || options.audience === '') {
		throw new TypeError('clavix: audience is required');
	}
	const max = options.maxIssuers ?? 100;
	if (!Number.isInteger(max) || max < 1) {
		throw new TypeError('clavix: maxIssuers must be a positive integer');
	}
	const rules: IssuerRules = {
		domain:
			options.domain === undefined
				? undefined
				: normaliseDomain(options.domain),
		listed: listIssuers(options.issuers ?? []),
	};
	const passthrough = Object.fromEntries(
		PASSTHROUGH.filter((name) => options[name] !== undefined).map((name) => [
			name,
			options[name],
		]),
	);
	const warm = options.warm ?? [];
	if (warm.length > max) {
		throw new TypeError('clavix: warm lists more issuers than maxIssuers');
	}
	const verifiers = new Lru<JwksJwt>(max);

	for (const issuer of warm) {
		if (resolveIssuer(rules, issuer) === undefined) {
			throw new TypeError(`clavix: warm issuer ${issuer} is not allowed`);
		}
	}
	const verifierOf = (issuer: string): JwksJwt => {
		let verifier = verifiers.get(issuer);
		if (verifier === undefined) {
			verifier = createJwt({
				...(passthrough as Pick<ClavixOptions, 'audience'>),
				discovery: issuer,
				profile: 'rfc9068',
			});
			verifiers.set(issuer, verifier);
		}
		return verifier;
	};

	const tenantOf = (issuer: string) => resolveIssuer(rules, issuer)?.tenant;
	const schema = principalSchema(tenantOf);

	const self: ClavixVerifier = {
		tenantOf,
		ready: async () =>
			(
				await Promise.all(warm.map((issuer) => verifierOf(issuer).ready()))
			).every(Boolean),
		bearer: (guard) =>
			bearer({
				jwt: self,
				schema,
				...(guard?.cookie === undefined ? {} : { cookie: guard.cookie }),
			}),
		async verify(token) {
			const issuer = unverifiedIssuer(token);
			if (issuer === undefined) return { ok: false, reason: 'malformed' };
			if (resolveIssuer(rules, issuer) === undefined) {
				return { ok: false, reason: 'issuer' };
			}
			return verifierOf(issuer).verify(token);
		},
	};
	return self;
}
