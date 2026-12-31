import type { OidcContext } from './context';
import { OidcError } from './errors';
import { rateLimited, type SignInVerdict } from './limit';
import { s256 } from './seal';

/** The calls to the provider a session limit counts, each apart. */
export type SessionCall = 'refresh' | 'sign-out';

/** Counts the calls a sealed session makes to the provider. */
export interface SessionLimit {
	check(visit: {
		/**
		 * SHA-256 of the issuer, the client id and the token presented: the
		 * refresh token, or the access token at a sign-out without one. A copy of
		 * a cookie keeps its key; a rotation of the token gives the session a new one.
		 */
		readonly key: string;
		readonly call: SessionCall;
	}): SignInVerdict | Promise<SignInVerdict>;
}

/** What names the caller's own client in a key, and how long `setTimeout` waits. */
type Caller = Pick<OidcContext, 'issuer' | 'clientId'>;
const MAX_TIMER_MS = 2_147_483_647;

const MESSAGES: Record<SessionCall, string> = {
	refresh: 'too many refreshes of this session',
	'sign-out':
		'too many sign-outs of this session: its tokens were not revoked at the provider',
};

/** `work`, or a rejection after `ms`: what `work` settles to later is ignored. */
async function within<T>(work: Promise<T>, ms: number): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<never>((_, reject) => {
		timer = setTimeout(
			() =>
				reject(new Error(`The session limit did not answer within ${ms} ms.`)),
			Math.min(ms, MAX_TIMER_MS),
		);
	});
	try {
		return await Promise.race([work, late]);
	} finally {
		clearTimeout(timer);
	}
}

/**
 * The SHA-256 that stands for `tokens` of this client, so that none is held or
 * shown in clear. A JSON array, so that no two sets of parts join into one string.
 */
export const limitKey = (
	{ issuer, clientId }: Caller,
	...tokens: (string | null)[]
): Promise<string> => s256(JSON.stringify([issuer, clientId, ...tokens]));

/**
 * Asks `limit` about one call to the provider made with `token`, for `ms` at
 * most: the refusal to raise, or `undefined`.
 */
async function sessionRefusal(
	caller: Caller,
	limit: SessionLimit,
	token: string,
	call: SessionCall,
	ms: number,
): Promise<OidcError | undefined> {
	const key = await limitKey(caller, token);
	const verdict = await within((async () => limit.check({ key, call }))(), ms);
	if (verdict.allowed === true) return undefined;
	return rateLimited(MESSAGES[call], verdict.retryAfterSeconds);
}

/**
 * Lets a refresh presenting `token` go on, or throws: `rate-limited` when
 * refused, a transient `refresh-failed` when `check` cannot answer within `ms`.
 */
export async function admitRefresh(
	caller: Caller,
	limit: SessionLimit,
	token: string,
	ms: number,
): Promise<void> {
	let refusal: OidcError | undefined;
	try {
		refusal = await sessionRefusal(caller, limit, token, 'refresh', ms);
	} catch (cause) {
		throw new OidcError(
			'refresh-failed',
			'The session limit could not be checked.',
			undefined,
			{ cause, transient: true },
		);
	}
	if (refusal) throw refusal;
}

/**
 * How long a sign-out may spend revoking `token`, out of `budgetMs`; `undefined`
 * when refused, which `report` hears. The check comes out of the budget and gets
 * half of it at most. One that cannot answer never leaves the tokens live.
 */
export async function revocationTime(
	caller: Caller,
	limit: SessionLimit,
	token: string,
	budgetMs: number,
	report: (error: OidcError) => void,
): Promise<number | undefined> {
	const started = performance.now();
	let refusal: OidcError | undefined;
	try {
		refusal = await sessionRefusal(
			caller,
			limit,
			token,
			'sign-out',
			Math.ceil(budgetMs / 2),
		);
	} catch {
		// Signing out matters more than the budget.
	}
	if (refusal) {
		report(refusal);
		return undefined;
	}
	const left = budgetMs - (performance.now() - started);
	return Math.ceil(Math.max(left, budgetMs / 2));
}
