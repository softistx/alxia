import { readCookie, serializeCookie } from '../session/serialize';
import { CHALLENGE_SECONDS, type OidcContext } from './context';
import { isFlow } from './stored';

/** How many sign-ins a browser can have under way: more would weigh on the `Cookie` header. */
const MAX_FLOWS = 3;

/** `<name>_flow_<hash of the state>`: the state comes from a URL, its hash is always a cookie name. */
const flowName = (ctx: OidcContext, state: string): string =>
	`${ctx.cookies.names.challenge}_${new Bun.CryptoHasher('sha256').update(state).digest('hex').slice(0, 16)}`;

/** The names of the request's per-state flow cookies. */
function flowNames(ctx: OidcContext, request: Request): string[] {
	const prefix = `${ctx.cookies.names.challenge}_`;
	const names = (request.headers.get('cookie')?.split(';') ?? [])
		.map((pair) => pair.slice(0, pair.indexOf('=')).trim())
		.filter((name) => name.startsWith(prefix));
	return [...new Set(names)];
}

const cookie = (
	ctx: OidcContext,
	name: string,
	value: string,
	maxAge: number,
): string =>
	serializeCookie(name, value, {
		maxAge,
		path: '/',
		secure: ctx.options.secure,
		sameSite: 'lax',
	});

/** When the flow of a cookie expires; 0 for one that no longer opens, so it goes first. */
async function expiryOf(
	ctx: OidcContext,
	request: Request,
	name: string,
): Promise<number> {
	const sealed = readCookie(request, name);
	const flow = sealed ? await ctx.flowSeal.open(sealed) : null;
	return isFlow(flow) ? flow.exp : 0;
}

/**
 * The `Set-Cookie` values of a new sign-in: its own cookie, and the removal of
 * the oldest ones past {@link MAX_FLOWS}.
 */
export async function startFlow(
	ctx: OidcContext,
	request: Request,
	state: string,
	sealed: string,
): Promise<string[]> {
	const kept = await Promise.all(
		flowNames(ctx, request).map(async (name) => ({
			name,
			exp: await expiryOf(ctx, request, name),
		})),
	);
	const dropped = kept
		.sort((a, b) => b.exp - a.exp)
		.slice(MAX_FLOWS - 1)
		.map(({ name }) => cookie(ctx, name, '', 0));
	return [
		...dropped,
		cookie(ctx, flowName(ctx, state), sealed, CHALLENGE_SECONDS),
	];
}

/** What a callback finds for the `state` it was called with. */
export interface FoundFlow {
	/** The sealed flow, `null` when this browser holds none for that state. */
	readonly sealed: string | null;
	/** Removes the cookie read, and no other; `null` when none was. */
	readonly clear: string | null;
	/** Whether the browser has another sign-in under way. */
	readonly others: boolean;
}

/**
 * The flow cookie of `state`. The single cookie of earlier releases is read when
 * there is none, for a sign-in begun before a deploy; its own state is then
 * checked like any other.
 */
export function findFlow(
	ctx: OidcContext,
	request: Request,
	state: string | null,
): FoundFlow {
	const names = flowNames(ctx, request);
	const own = state === null ? undefined : flowName(ctx, state);
	const found =
		own !== undefined && names.includes(own)
			? own
			: ctx.cookies.challengeOf(request) === null
				? undefined
				: ctx.cookies.names.challenge;
	return {
		sealed: found === undefined ? null : readCookie(request, found),
		clear: found === undefined ? null : cookie(ctx, found, '', 0),
		others: names.length > 0,
	};
}
