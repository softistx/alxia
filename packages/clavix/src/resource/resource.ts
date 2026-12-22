import { clavix } from '../clavix';
import { resolveDpop } from '../dpop';
import { guard as bearerGuard, boundKey } from '../guard';
import { principalSchema } from '../principal';
import { provenRequests } from './proven';
import { holdsAny, requiredScopes } from './scopes';
import type { ClavixResource, ClavixResourceOptions } from './types';
import { viewerMiddleware } from './viewer';

const credentials = /^(Bearer|DPoP)\s+(\S+)$/i;

/** The tenant of an issuer: the first label of its host. */
const tenantOf = (issuer: string) =>
	new URL(issuer).hostname.split('.')[0] ?? '';

/**
 * Clavix as the identity provider of an API, in a few lines: the verifier
 * of the tenant's issuer (warmed, DPoP proofs checked with the replay
 * store), a middleware that gives every route a `viewer`, and the viewer
 * of a stream. The app writes `viewerOf(principal)`.
 *
 * ```ts
 * const resource = clavixResource({
 *   issuer: settings.issuer,
 *   audience: settings.audience,
 *   origin: settings.origin,
 *   replay: redisDpopReplayStore(redis.client, { name: 'dpop' }),
 *   viewerOf: (principal) => viewers.find(principal.subject),
 * });
 * alxia().use(resource.viewer).get('/me', ({ viewer, reply }) => reply(200, viewer));
 * ```
 */
export function clavixResource<Viewer>(
	options: ClavixResourceOptions<Viewer>,
): ClavixResource<Viewer> {
	const { issuer, audience, origin, replay } = options;
	const scopes = requiredScopes(options.scope);
	const tenant = options.tenant ?? tenantOf(issuer);
	const requireDpop = options.requireDpop === true;
	const dpop = {
		origin,
		replay,
		...(options.nonce === undefined ? {} : { nonce: options.nonce }),
	};
	const verifier = clavix({
		issuers: { [issuer]: tenant },
		audience,
		warm: [issuer],
		dpop,
	});
	const principal = principalSchema(verifier.tenantOf);
	const guard = bearerGuard({
		jwt: verifier,
		schema: principal,
		dpop: resolveDpop(dpop),
		requireDpop,
	});
	const proven = provenRequests();
	const schema = principal['~standard'];
	return {
		viewer: viewerMiddleware(options, guard, proven),
		ready: verifier.ready,
		async streamViewer(request) {
			const found = credentials.exec(
				request.headers.get('authorization') ?? '',
			);
			const token = found?.[2];
			if (token === undefined) return null;
			const verified = await verifier.verify(token);
			if (!verified.ok) return null;
			// The proof is never read again: the `viewer` guard checked it, and
			// spent its `jti`, when the stream's request started. A bound token
			// is therefore trusted only on a request that guard accepted, and
			// stays consistent with its scheme (DPoP when bound, Bearer when not).
			const jkt = boundKey(verified.claims);
			const viaDpop = found?.[1]?.toLowerCase() === 'dpop';
			if (jkt === null || viaDpop !== (jkt !== undefined)) return null;
			if (requireDpop && jkt === undefined) return null;
			if (jkt !== undefined && !proven.has(request, token)) return null;
			const checked = await schema.validate(verified.claims);
			if (checked.issues !== undefined) return null;
			const { value } = checked;
			if (!holdsAny(value.scopes, scopes)) return null;
			return options.viewerOf(value);
		},
	};
}
