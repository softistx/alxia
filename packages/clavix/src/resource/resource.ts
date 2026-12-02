import { clavix } from '../clavix';
import { resolveDpop, verifyProof } from '../dpop';
import { boundKey } from '../guard';
import { principalSchema } from '../principal';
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
	if (
		options.scope !== undefined &&
		!/^[\x21\x23-\x5B\x5D-\x7E]*$/.test(options.scope)
	) {
		throw new TypeError(
			'clavixResource: scope is one token, without spaces or quotes',
		);
	}
	const tenant = options.tenant ?? tenantOf(issuer);
	const verifier = clavix({
		issuers: { [issuer]: tenant },
		audience,
		warm: [issuer],
		dpop: {
			origin,
			replay,
			...(options.nonce === undefined ? {} : { nonce: options.nonce }),
		},
	});
	const scope = options.scope ?? '';
	const proofOptions = resolveDpop({
		origin,
		replay,
		...(options.nonce === undefined ? {} : { nonce: options.nonce }),
	});
	const guard = verifier.bearer();
	const schema = principalSchema(verifier.tenantOf)['~standard'];
	return {
		viewer: viewerMiddleware(options, guard),
		ready: verifier.ready,
		async streamViewer(request) {
			const found = credentials.exec(
				request.headers.get('authorization') ?? '',
			);
			const token = found?.[2];
			if (token === undefined) return null;
			const verified = await verifier.verify(token);
			if (!verified.ok) return null;
			// The key binding is checked as the guard does: a bound token needs
			// the DPoP scheme and a proof for this very request; an unbound one
			// the Bearer scheme.
			const jkt = boundKey(verified.claims);
			const viaDpop = found?.[1]?.toLowerCase() === 'dpop';
			if (jkt === null || viaDpop !== (jkt !== undefined)) return null;
			if (jkt !== undefined) {
				const proof = await verifyProof(
					{
						proof: request.headers.get('dpop'),
						method: request.method,
						path: new URL(request.url).pathname,
						accessToken: token,
						jkt,
					},
					proofOptions,
				);
				if (!proof.ok) return null;
			}
			const checked = await schema.validate(verified.claims);
			if (checked.issues !== undefined) return null;
			const principal = checked.value;
			if (scope && !principal.scopes.includes(scope)) return null;
			return options.viewerOf(principal);
		},
	};
}
