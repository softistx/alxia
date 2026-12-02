import { check, type StandardSchemaV1 } from '@softistx/alxia';
import type { JwtClaims, Verifier } from '@softistx/alxia-jwt';
import { checkBinding, type DpopReason, type ResolvedDpop } from './dpop';
import type { ClavixPrincipal } from './principal';

/** The close code of a refused `connection_init` (graphql-transport-ws "Unauthorized", what graxia's `refuse()` sends). */
export const SOCKET_UNAUTHORIZED = 4401;
/** The close code of a socket that outlived its token or whose user was disabled (graphql-transport-ws "Forbidden", graxia's). */
export const SOCKET_FORBIDDEN = 4403;

/** Why a connection is refused: the verifier's, the principal's and DPoP's reasons. */
export type ClavixSocketReason =
	| 'missing'
	| 'malformed'
	| 'claims'
	| Exclude<Awaited<ReturnType<Verifier['verify']>>, { ok: true }>['reason']
	| DpopReason;

export type ClavixSocketResult =
	| {
			readonly ok: true;
			readonly principal: ClavixPrincipal;
			/** When the token expires, in milliseconds since the epoch; `undefined` without `exp`. */
			readonly expiresAt: number | undefined;
	  }
	| { readonly ok: false; readonly reason: ClavixSocketReason };

/** What a connection offers: the credentials of its `connection_init` (or of its handshake) and the endpoint's path. */
export interface ClavixSocketInput {
	/** `Bearer <token>` or `DPoP <token>`. */
	readonly authorization: string | null | undefined;
	/** The DPoP proof, for a `DPoP` token. */
	readonly proof: string | null | undefined;
	/** The path of the upgrade request, as the API received it (`dpop.base` adds a stripped prefix). */
	readonly path: string;
}

/** An authenticated connection, handed to `onAuthenticated`. */
export interface ClavixConnection {
	readonly principal: ClavixPrincipal;
	/** Closes the socket with 4403 `Forbidden`: a disabled user, a revoked session. */
	close(reason?: string): void;
}

export interface ClavixSocketOptions {
	/** The `connectionParams` key holding `Bearer <token>` or `DPoP <token>`. `authorization` by default. */
	readonly authorization?: string;
	/** The `connectionParams` key holding the DPoP proof. `dpop` by default. */
	readonly proof?: string;
	/**
	 * Called once a connection is authenticated, before its acknowledgement:
	 * keep the connection (by `principal.subject`, say) so that a webhook
	 * (`user.disabled`) can `close()` it. The package keeps no registry.
	 */
	readonly onAuthenticated?: (connection: ClavixConnection) => void;
}

/** A key into graxia's per-connection state (its `StateKey`, built by hand: no import of graxia). */
interface StateKey<T> {
	readonly name: string;
	readonly id: symbol;
	readonly '~type'?: T;
}

interface State {
	set<T>(key: StateKey<T>, value: T): void;
	get<T>(key: StateKey<T>): T | undefined;
}

/** The part of `@softistx/alxia-graphql`'s `socket` context a plugin closes the connection with. */
interface SocketHandle {
	close(code?: number, reason?: string): void;
}

interface Authenticated {
	readonly principal: ClavixPrincipal;
	readonly expiresAt: number | undefined;
	readonly close: (reason?: string) => void;
}

/**
 * A graxia plugin, typed by structure so that this package imports none:
 * `graphql(app, { plugins: [socket.plugin] })`.
 */
export interface ClavixSocketPlugin {
	readonly name: 'clavix-socket';
	onConnect(payload: {
		readonly request: Request;
		readonly state: State;
		readonly serverContext: Readonly<Record<string, unknown>>;
		readonly connectionParams: Readonly<Record<string, unknown>> | undefined;
		refuse(): void;
	}): Promise<void>;
	onContext(payload: {
		readonly state: State;
	}): { readonly user: ClavixPrincipal } | undefined;
}

export interface ClavixSocket {
	/**
	 * Checks the credentials of one connection: the token (`Bearer` or
	 * `DPoP`), and for a bound token its proof, against `htm` `GET` and the
	 * endpoint's URL. Never throws for a refusal; a replay store that fails
	 * throws, and the connection is not accepted.
	 */
	authenticate(input: ClavixSocketInput): Promise<ClavixSocketResult>;
	/** The graxia plugin: refuses a connection at `connection_init` (4401) and ends a socket past its token (4403). */
	readonly plugin: ClavixSocketPlugin;
}

/** The scheme and token of an `Authorization` value, `undefined` for anything but `Bearer` and `DPoP`. */
function readCredential(
	value: string | null | undefined,
): { readonly scheme: 'Bearer' | 'DPoP'; readonly token: string } | undefined {
	const [, name, token] = value?.match(/^(\S+)\s+(\S+)$/) ?? [];
	if (name === undefined || token === undefined) return undefined;
	const lower = name.toLowerCase();
	if (lower === 'bearer') return { scheme: 'Bearer', token };
	if (lower === 'dpop') return { scheme: 'DPoP', token };
	return undefined;
}

/** The longest delay a timer takes (about 24.8 days). */
const MAX_TIMER_MS = 2 ** 31 - 1;

const asString = (value: unknown): string | undefined =>
	typeof value === 'string' ? value : undefined;

export interface SocketParts {
	readonly jwt: Verifier;
	readonly schema: StandardSchemaV1<unknown, ClavixPrincipal>;
	readonly dpop: ResolvedDpop | undefined;
}

/** The WebSocket path of `clavix().socket()`: see the security guide. */
export function socket(
	parts: SocketParts,
	options: ClavixSocketOptions = {},
): ClavixSocket {
	const authorizationKey = options.authorization ?? 'authorization';
	const proofKey = options.proof ?? 'dpop';
	const key: StateKey<Authenticated> = {
		name: 'clavix-socket',
		id: Symbol('clavix-socket'),
	};

	async function authenticate(
		input: ClavixSocketInput,
	): Promise<ClavixSocketResult> {
		const credential = readCredential(input.authorization);
		if (credential === undefined) return { ok: false, reason: 'missing' };
		const verified = await parts.jwt.verify(credential.token);
		if (!verified.ok) return { ok: false, reason: verified.reason };
		const claims: JwtClaims = verified.claims;
		const bound = await checkBinding(
			{
				proof: input.proof ?? null,
				method: 'GET',
				path: input.path,
				token: credential.token,
				scheme: credential.scheme,
				claims,
			},
			parts.dpop,
		);
		if (bound !== undefined && 'reason' in bound) {
			return { ok: false, reason: bound.reason };
		}
		const checked = await check(parts.schema, claims, 'body');
		if (!checked.ok) return { ok: false, reason: 'claims' };
		return {
			ok: true,
			principal: checked.value as ClavixPrincipal,
			expiresAt: claims.exp === undefined ? undefined : claims.exp * 1000,
		};
	}

	const plugin: ClavixSocketPlugin = {
		name: 'clavix-socket',
		async onConnect({
			request,
			state,
			serverContext,
			connectionParams,
			refuse,
		}) {
			// the handshake's own headers are the fallback of a client that can set them
			const result = await authenticate({
				authorization:
					asString(connectionParams?.[authorizationKey]) ??
					request.headers.get('authorization'),
				proof:
					asString(connectionParams?.[proofKey]) ?? request.headers.get('dpop'),
				path: new URL(request.url).pathname,
			});
			if (!result.ok) return refuse();
			const handle = serverContext['socket'] as SocketHandle | undefined;
			const close = (reason = 'Forbidden') =>
				handle?.close(SOCKET_FORBIDDEN, reason);
			state.set(key, {
				principal: result.principal,
				expiresAt: result.expiresAt,
				close,
			});
			const expiresAt = result.expiresAt;
			if (expiresAt !== undefined) {
				// a delay past the timer's maximum is re-armed, never closed early
				const arm = () => {
					const left = expiresAt - Date.now();
					const timer = setTimeout(
						() => (expiresAt <= Date.now() ? close('Token expired') : arm()),
						Math.min(Math.max(left, 0), MAX_TIMER_MS),
					);
					timer.unref();
				};
				arm();
			}
			options.onAuthenticated?.({ principal: result.principal, close });
		},
		onContext({ state }) {
			// HTTP and SSE operations carry no connection: the route's guard answers for them
			const connection = state.get(key);
			if (connection === undefined) return undefined;
			if (
				connection.expiresAt !== undefined &&
				connection.expiresAt <= Date.now()
			) {
				connection.close('Token expired');
				throw new Error('clavix: the token of this connection has expired');
			}
			return { user: connection.principal };
		},
	};
	return { authenticate, plugin };
}
