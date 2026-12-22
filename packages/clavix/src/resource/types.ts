import type { Empty, Middleware, Next, Reply } from '@softistx/alxia';
import type { DpopNonce, DpopReplayStore } from '../dpop';
import type { ClavixPrincipal } from '../principal';

/**
 * The fields of a principal every path guarantees: the account's `(iss, sub)`
 * key and the granted scopes. A `viewerOf` typed on it serves the `viewer`
 * guard and `streamViewer` alike, and any code that has only a token's claims
 * can build one.
 */
export type ClavixSubject = Pick<
	ClavixPrincipal,
	'issuer' | 'subject' | 'scopes'
>;

/**
 * Maps a verified principal to the app's own viewer, or to `null` when the
 * account is inactive (disabled, erased): the request is then a 401. It
 * may throw: the store it reads is down, which is a 503, never a 401.
 *
 * Both paths (the `viewer` guard and `streamViewer`) pass the full
 * `ClavixPrincipal`, so an inline `(principal) => …` reads `tenant` and
 * `claims`. A function typed on `ClavixSubject` is accepted as it is, with
 * no cast: it reads only the fields every path provides, and a caller that
 * has only a token's claims can call it too.
 */
export type ViewerOf<Viewer> = (
	principal: ClavixPrincipal,
) => Viewer | null | Promise<Viewer | null>;

/** Why `clavixResource()` refuses a request. */
export interface ClavixRefusal {
	/** The status: 401 (no or a refused token or proof, or an inactive account), 403 (a missing scope) or 503 (the issuer or a store cannot answer). */
	readonly status: 401 | 403 | 503;
	/**
	 * The reason: the guard's (`missing`, `signature`, `dpop_proof_replay`,
	 * `keys_unavailable`, …), or `inactive`, `insufficient_scope`,
	 * `unavailable`.
	 */
	readonly reason: string;
}

export interface ClavixResourceOptions<Viewer> {
	/** The tenant's issuer: the only one allowed, and the one whose keys `ready()` waits for. `https` (`http` on localhost). */
	readonly issuer: string;
	/** The API's identifier at Clavix: a token's `aud` must contain it. */
	readonly audience: string;
	/**
	 * The public origin of the API (scheme and host, no path): a DPoP proof's
	 * `htu` must be this plus the request path. Configured, never read from a
	 * header.
	 */
	readonly origin: string;
	/**
	 * Where the proofs' `jti` are remembered, shared by every instance:
	 * `redisDpopReplayStore(client, { name })` from `@softistx/alxia-redis`.
	 * `memoryDpopReplayStore()` for a spec or one instance in development.
	 */
	readonly replay: DpopReplayStore;
	/** A server nonce for the proofs (`hmacDpopNonce`). Optional. */
	readonly nonce?: DpopNonce;
	/**
	 * Accepts DPoP-bound tokens only: a token with no `cnf.jkt` is a 401
	 * `dpop_binding_required`, before `viewerOf`, every refusal is challenged
	 * with `DPoP` alone, and `streamViewer` answers `null` for it. A request
	 * without `Authorization` still goes on anonymous. `false` by default.
	 */
	readonly requireDpop?: boolean | undefined;
	/**
	 * The scope a token must carry: one scope, or a list of which it must
	 * carry at least one (any-of, so a person's scope and a machine's can both
	 * open the API). Each is a token without spaces or quotes. Left out, none
	 * is required. Finer checks read `principal.scopes` in `viewerOf`.
	 */
	readonly scope?: string | readonly string[] | undefined;
	/**
	 * The tenant the issuer stands for. The first label of its host by
	 * default (`https://acme.clavix.example` is `acme`).
	 */
	readonly tenant?: string;
	/** The app's mapping from the verified principal to its viewer: all it writes. */
	readonly viewerOf: ViewerOf<Viewer>;
	/**
	 * Whether a request carries a viewer. A route that does not (probes,
	 * webhooks) goes on anonymous, its `Authorization` header unread. Every
	 * route by default.
	 */
	readonly carries?: (request: Request) => boolean;
	/**
	 * The JSON body of a refusal, in the API's own error shape. Left out,
	 * the guard's `{ error, reason }` is kept (and RFC 9457 problems under
	 * `alxia({ errors: 'problem' })`). The guard's `WWW-Authenticate` and
	 * `DPoP-Nonce` headers are kept either way.
	 */
	readonly body?: (refusal: ClavixRefusal) => unknown;
	/**
	 * Called with what a store or the viewer mapping threw, before the 503.
	 * Log it here; it never reaches the client.
	 */
	readonly onError?: (error: unknown) => void;
}

/** What the middleware adds to the context of every route after it. */
export interface ClavixViewerContext<Viewer> {
	/** The app's viewer, or `null` for a request without `Authorization` (or a route that carries none). */
	readonly viewer: Viewer | null;
}

/**
 * What `resource.viewer` makes: it reads the request's token and DPoP proof
 * and gives routes a `viewer`, or answers 401, 403 or 503.
 */
export type ClavixViewerMiddleware<Viewer> = Middleware<
	Empty,
	Promise<
		| Reply<401, unknown>
		| Reply<403, unknown>
		| Reply<503, unknown>
		| Next<ClavixViewerContext<Viewer>>
	>
>;

export interface ClavixResource<Viewer> {
	/** The middleware: `app.use(resource.viewer)`. */
	readonly viewer: ClavixViewerMiddleware<Viewer>;
	/**
	 * The viewer of a long-lived stream (a subscription, a WebSocket
	 * upgrade) from its own request, with the token re-checked alone:
	 * signature, `iss`, `aud`, `exp`, the `scope` option and `viewerOf`. The
	 * DPoP proof and the replay store are never consulted again: the HTTP
	 * guard (`viewer`) checked the proof, and spent its `jti`, when that
	 * request started, so a second check would refuse every stream. It trusts
	 * the guard for the proof: a token bound to a key (`cnf.jkt`) is accepted
	 * only on the very `Request` object the guard accepted, never a copy (in
	 * alxia-graphql's `context` factory that is `serverContext.request`: over
	 * WebSocket the factory's own `request` is a per-operation copy), and is `null` on a route the guard never saw
	 * (excluded by `carries`, declared before `viewer`, outside the chain). A
	 * bound token must carry the `DPoP` scheme, an unbound one `Bearer`, and
	 * an unbound token needs no guarded request. `null` for a missing, refused,
	 * expired or out-of-scope token, an unavailable key set (the stream ends
	 * and the client resubscribes) or an inactive account. A throw of
	 * `viewerOf` (its store is down) propagates: the caller decides, there is
	 * no response to turn into a 503 here.
	 */
	streamViewer(request: Request): Promise<Viewer | null>;
	/** `true` once the issuer's keys are loaded: `health({ checks: { clavix: resource.ready } })`. Never throws. */
	ready(): Promise<boolean>;
}
