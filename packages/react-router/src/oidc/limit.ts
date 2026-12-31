/**
 * An optional limit per visitor address on the two routes that call the
 * provider. Only the app sees that address: to the provider, every visitor
 * calls from the app's own.
 */

import type { ProviderLike } from '../context';
import { visitorIp } from './address';
import { OidcError } from './errors';

/** Which route asks: the two are counted apart. */
export type SignInStep = 'start' | 'callback';

/** What a {@link SignInLimit} answers. */
export type SignInVerdict =
	| { readonly allowed: true }
	| {
			readonly allowed: false;
			/** How long to wait; sent as `Retry-After`, rounded up to whole seconds. */
			readonly retryAfterSeconds?: number | undefined;
	  };

/** The app's own counter, on whatever store it keeps. */
export interface SignInLimit {
	/**
	 * Counts one visit and says whether it may go on. It runs before any call to
	 * the provider, and for a callback only once it matches a sign-in this browser
	 * started. `ip` is the address alxia gives the request, `undefined` when
	 * the server does not know it. A `check` that throws fails the request:
	 * catch inside it to let visitors through while the store is down.
	 */
	check(visit: {
		readonly ip: string | undefined;
		readonly step: SignInStep;
	}): SignInVerdict | Promise<SignInVerdict>;
}

/** The refusal of this visit, or `undefined` when it may go on. */
export async function signInRefusal(
	limit: SignInLimit,
	context: ProviderLike | undefined,
	step: SignInStep,
): Promise<OidcError | undefined> {
	const verdict = await limit.check({ ip: visitorIp(context), step });
	if (verdict.allowed === true) return undefined;
	// No `Set-Cookie`: the flow and its code are kept, to be used after the wait.
	return rateLimited(
		'too many sign-in attempts from this address',
		verdict.retryAfterSeconds,
	);
}

/** A `rate-limited` refusal, with its wait in the error and in its headers. */
export function rateLimited(
	message: string,
	seconds: number | undefined,
): OidcError {
	const retryAfterSeconds = wholeSeconds(seconds);
	const headers = new Headers({ 'cache-control': 'no-store' });
	if (retryAfterSeconds !== undefined) {
		headers.set('retry-after', String(retryAfterSeconds));
	}
	return new OidcError('rate-limited', message, headers, {
		transient: true,
		retryAfterSeconds,
	});
}

/** A `Retry-After` value: positive whole seconds, or none. */
function wholeSeconds(seconds: number | undefined): number | undefined {
	if (typeof seconds !== 'number' || !(seconds > 0)) return undefined;
	const whole = Math.ceil(seconds);
	return Number.isSafeInteger(whole) ? whole : undefined;
}
