import { errorFormat, problem, problemOf } from '@softistx/alxia';
import type { ClavixGuard } from '../guard';
import type { ClavixPrincipal } from '../principal';
import type { ProvenRequests } from './proven';
import { holdsAny, requiredScopes } from './scopes';
import type {
	ClavixRefusal,
	ClavixResourceOptions,
	ClavixViewerMiddleware,
} from './types';

type Next = (added: { viewer: unknown }) => Promise<unknown>;

/** The minimum of alxia's middleware context this reads. */
interface Ctx {
	readonly request: Request;
	reply(status: number, body: unknown, init?: unknown): unknown;
}

const NAMES = {
	401: 'unauthorized',
	403: 'forbidden',
	503: 'unavailable',
} as const;

/** A refusal this module makes itself, in the app's error shape or alxia's. */
function refuse(
	ctx: Ctx,
	options: ClavixResourceOptions<unknown>,
	refusal: ClavixRefusal,
	extra: Readonly<Record<string, unknown>> = {},
	challenge?: string,
) {
	const headers: Record<string, string> = { 'cache-control': 'no-store' };
	if (challenge !== undefined) headers['www-authenticate'] = challenge;
	if (options.body !== undefined) {
		return ctx.reply(refusal.status, options.body(refusal), { headers });
	}
	if (errorFormat(ctx as never) === 'problem') {
		return problem(
			problemOf(ctx as never, {
				status: refusal.status,
				detail: refusal.reason,
				reason: refusal.reason,
				...extra,
			}),
			{ headers },
		);
	}
	return ctx.reply(
		refusal.status,
		{ error: NAMES[refusal.status], reason: refusal.reason, ...extra },
		{ headers },
	);
}

/** The guard's own problem+json 401 or 503, in the app's error shape, headers kept. */
function reshape(
	ctx: Ctx,
	result: unknown,
	body: NonNullable<ClavixResourceOptions<unknown>['body']>,
): unknown {
	const replied = result as {
		status?: unknown;
		body?: { reason?: unknown } | null;
		headers?: HeadersInit;
	} | null;
	if (replied === null || typeof replied !== 'object') return result;
	const { status } = replied;
	if (status !== 401 && status !== 503) return result;
	const headers = new Headers(replied.headers);
	if (!(headers.get('content-type') ?? '').includes('problem+json')) {
		return result;
	}
	headers.delete('content-type');
	const reason = replied.body?.reason;
	return ctx.reply(
		status,
		body({
			status,
			reason: typeof reason === 'string' ? reason : 'unauthorized',
		}),
		{ headers },
	);
}

/** `ctx` with the guard's 401 and 503 replies in the app's error shape; other replies pass. */
function shaped(
	ctx: Ctx,
	body: NonNullable<ClavixResourceOptions<unknown>['body']>,
): Ctx {
	return Object.create(ctx, {
		reply: {
			value: (status: number, replied: unknown, init?: unknown) => {
				if (status !== 401 && status !== 503) {
					return ctx.reply(status, replied, init);
				}
				const reason = (replied as { reason?: string } | null)?.reason;
				return ctx.reply(
					status,
					body({ status, reason: reason ?? 'unauthorized' }),
					init,
				);
			},
		},
	}) as Ctx;
}

/** The viewer of a request: the guard judges the token and its proof, then the app maps the principal. */
export function viewerMiddleware<Viewer>(
	options: ClavixResourceOptions<Viewer>,
	guard: ClavixGuard,
	proven: ProvenRequests,
): ClavixViewerMiddleware<Viewer> {
	const scopes = requiredScopes(options.scope);
	const scope = scopes.join(' ');
	const carries = options.carries ?? (() => true);
	const body = options.body;
	const run = guard as unknown as (
		ctx: Ctx,
		next: (added: { user: ClavixPrincipal }) => Promise<unknown>,
	) => Promise<unknown>;
	const middleware = async (context: unknown, next: Next) => {
		const ctx = context as Ctx;
		const { request } = ctx;
		if (!carries(request) || !request.headers.has('authorization')) {
			return next({ viewer: null });
		}
		// The guard's own 401 and 503 take the app's error shape, with their
		// challenge and nonce headers; its other replies pass.
		const guarded = body === undefined ? ctx : shaped(ctx, body);
		let proceeded = false;
		let entered = false;
		try {
			const result = await run(guarded, async ({ user }) => {
				entered = true;
				proven.prove(request);
				if (!holdsAny(user.scopes, scopes)) {
					// RFC 6750 section 3.1, as `requireScope` answers it.
					const scheme = /^dpop\s/i.test(
						request.headers.get('authorization') ?? '',
					)
						? 'DPoP'
						: 'Bearer';
					return refuse(
						ctx,
						options,
						{ status: 403, reason: 'insufficient_scope' },
						{ scope },
						`${scheme} error="insufficient_scope", scope="${scope}"`,
					);
				}
				const viewer = await options.viewerOf(user);
				// An inactive account: the token is valid, so refreshing it would
				// not help: no challenge.
				if (viewer === null) {
					return refuse(ctx, options, { status: 401, reason: 'inactive' });
				}
				proceeded = true;
				return next({ viewer });
			});
			// Under `errors: 'problem'` the guard answers through `problem()`,
			// not `reply`: its 401 and 503 take the app's shape here.
			if (body !== undefined && !entered) return reshape(ctx, result, body);
			return result;
		} catch (error) {
			// What runs after the guard (a route, a resolver) is never taken
			// for an outage.
			if (proceeded) throw error;
			// A store (the replay cache) or the viewer's read could not answer:
			// a 503, never an anonymous request, and never a 401 a BFF would
			// read as an expired session.
			options.onError?.(error);
			return refuse(ctx, options, { status: 503, reason: 'unavailable' });
		}
	};
	return middleware as unknown as ClavixViewerMiddleware<Viewer>;
}
