import { keepNonce } from '../oidc/dpop';
import { assertApiUrl, publicUrlOf } from './api-url';
import type { RequestState } from './state';

/** What a relay (`/media`, `/live`) needs of the session. */
interface Session {
	hasSession(request: Request): Promise<boolean>;
	stateOf(request: Request): Promise<RequestState>;
}

/** The requests a relay built once for every call (`/live`) took a token for, under a SHA-256 of the token. */
const tokenKey = (token: string) =>
	new Bun.CryptoHasher('sha256').update(token).digest('hex');

/** The largest body held in memory, to send it a second time on a nonce answer. */
const MAX_REPLAY_BYTES = 1_048_576;

/**
 * The upstream's copies of a call. A body is held, and so can be sent twice, only
 * when its `Content-Length` says it is small enough: one that is longer, or of
 * unknown length, is streamed once.
 */
async function copies(request: Request) {
	const length = request.headers.get('content-length');
	const small = length !== null && Number(length) <= MAX_REPLAY_BYTES;
	// The upstream never follows a redirect: it would carry the proof elsewhere.
	if (request.body === null || !small) {
		const spare =
			request.body === null
				? new Request(request, { redirect: 'manual' })
				: null;
		return {
			first: new Request(request, { redirect: 'manual' }),
			again: () => spare,
		};
	}
	const body = await request.arrayBuffer();
	const copy = () =>
		new Request(request.url, {
			method: request.method,
			headers: request.headers,
			signal: request.signal,
			redirect: 'manual',
			body,
		});
	return { first: copy(), again: copy };
}

const bearerOf = (request: Request) =>
	/^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];

/**
 * The relays' side of the session. The relay libraries put the access token in
 * `Authorization: Bearer`; `fetch` turns that into `DPoP` and a proof for the
 * API's public URL.
 */
export function relays(
	session: Session,
	urls: { readonly publicBase: string; readonly internalBase: string },
) {
	const live = new Map<string, Set<Request>>();
	const liveKeys = new WeakMap<Request, string>();

	async function tokenOf(request: Request): Promise<string | null> {
		if (!(await session.hasSession(request))) return null;
		const { latest, unreachable } = await session.stateOf(request);
		// Not "nobody": the relay answers 503 and the session is kept.
		if (!latest && unreachable) throw unreachable;
		return latest?.accessToken ?? null;
	}

	return {
		/**
		 * The access token a relay sends upstream, `null` without a session. Throws
		 * the transient `OidcError` when the issuer could not refresh it, which the
		 * media and subscription proxies answer 503.
		 */
		tokenOf,
		/**
		 * `tokenOf` for a relay built once for every call (`/live`): its `fetch` is
		 * not given the request, so this remembers it (under the token's hash, never
		 * the token) for `fetch` to find the user to sign with. Pair it with `forget`.
		 */
		async liveTokenOf(request: Request): Promise<string | null> {
			const token = await tokenOf(request);
			if (!token) return null;
			const key = tokenKey(token);
			const sources = live.get(key) ?? new Set<Request>();
			sources.add(request);
			live.set(key, sources);
			liveKeys.set(request, key);
			return token;
		},
		/** Drops what `liveTokenOf` kept: the relay answered (its stream is open, or it failed). */
		forget(request: Request): void {
			const key = liveKeys.get(request);
			if (!key) return;
			liveKeys.delete(request);
			const sources = live.get(key);
			sources?.delete(request);
			if (sources?.size === 0) live.delete(key);
		},
		/**
		 * The relays' `fetch`: the bearer token they set becomes `Authorization:
		 * DPoP` with a proof for the API's public URL. `source` is the incoming
		 * request (the media relays build their options per request); without it
		 * the user is found through `liveTokenOf`. A call whose user is not found
		 * is answered 401, never forwarded with a bare bearer token; one whose
		 * user the issuer could not refresh is answered 503. A
		 * `use_dpop_nonce` answer is signed again and sent once more, and the
		 * API's nonce is kept for the next call. A body is replayed only when its
		 * `Content-Length` declares at most 1 MiB: a larger or unsized upload is
		 * never held in memory and keeps its 401.
		 */
		fetch(upstream: (request: Request) => Promise<Response>, source?: Request) {
			return async (request: Request): Promise<Response> => {
				assertApiUrl(request.url, urls);
				const token = bearerOf(request);
				const from =
					source ??
					(token
						? live.get(tokenKey(token))?.values().next().value
						: undefined);
				const state = from ? await session.stateOf(from) : undefined;
				if (state && !state.latest && state.unreachable) {
					return new Response(null, { status: 503 });
				}
				const dpop = state?.latest?.dpop;
				if (!token || !dpop) return new Response(null, { status: 401 });
				const url = publicUrlOf(
					request.url,
					urls.internalBase,
					urls.publicBase,
				);
				const sign = async (target: Request, nonce?: string) => {
					const { authorization, dpop: proof } = await dpop.headers({
						method: target.method,
						url,
						nonce,
					});
					target.headers.set('authorization', authorization);
					target.headers.set('dpop', proof);
				};
				const { first, again } = await copies(request);
				const send = async (target: Request, nonce?: string) => {
					await sign(target, nonce);
					const response = await upstream(target);
					const sent = response.headers.get('dpop-nonce');
					if (sent) keepNonce(dpop, url, sent);
					return response;
				};
				const response = await send(first);
				const nonce = response.headers.get('dpop-nonce');
				const retry = response.status === 401 && nonce ? again() : null;
				return retry && nonce ? send(retry, nonce) : response;
			};
		},
	};
}

/** What {@link relays} gives: the relay side of the session. */
export type ClavixRelay = ReturnType<typeof relays>;
