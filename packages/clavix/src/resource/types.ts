import type { Empty, Middleware, Next, Reply } from '@softistx/alxia';
import type { DpopNonce, DpopReplayStore } from '../dpop';
import type { ClavixPrincipal } from '../principal';

/**
 * Maps a verified principal to the app's own viewer, or to `null` when the
 * account is inactive (disabled, erased): the request is then a 401. It
 * may throw: the store it reads is down, which is a 503, never a 401.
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
	/** The scope every token must carry. Left out, none is required. */
	readonly scope?: string | undefined;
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
	 * upgrade) from its own request, checked like a route's: a token bound
	 * to a key (`cnf.jkt`) needs the `DPoP` scheme and a proof for that
	 * request (its `jti` is spent once), an unbound one the `Bearer` scheme.
	 * `null` for a missing, refused or out-of-scope token, or an inactive
	 * account. A throw of `viewerOf` (its store is down) propagates: the
	 * caller decides, there is no response to turn into a 503 here. So does a
	 * replay store that is down (a throw from the proof's `claim`): a proof is
	 * never accepted unchecked. With `nonce` set, a missing, stale or expired
	 * nonce is `null` too and the client never receives `DPoP-Nonce` here (a
	 * stream has no response to carry it): the client takes its nonce from an
	 * HTTP call to a route behind `viewer` first and signs the stream's proof
	 * with it.
	 */
	streamViewer(request: Request): Promise<Viewer | null>;
	/** `true` once the issuer's keys are loaded: `health({ checks: { clavix: resource.ready } })`. Never throws. */
	ready(): Promise<boolean>;
}
