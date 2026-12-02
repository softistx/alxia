import { errorFormat, problem, problemOf } from '@softistx/alxia';
import type { ClavixGuard } from '../guard';
import type { ClavixPrincipal } from '../principal';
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
) {
	const headers = { 'cache-control': 'no-store' };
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

/** The viewer of a request: the guard judges the token and its proof, then the app maps the principal. */
export function viewerMiddleware<Viewer>(
	options: ClavixResourceOptions<Viewer>,
	guard: ClavixGuard,
): ClavixViewerMiddleware<Viewer> {
	const scope = options.scope ?? '';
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
		const guarded =
			body === undefined
				? ctx
				: (Object.create(ctx, {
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
					}) as Ctx);
		let proceeded = false;
		try {
			return await run(guarded, async ({ user }) => {
				if (scope && !user.scopes.includes(scope)) {
					return refuse(
						ctx,
						options,
						{
							status: 403,
							reason: 'insufficient_scope',
						},
						{ scope },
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
