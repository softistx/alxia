// An optional limit per session on the two later calls to the provider: a refresh and the
// revocation of a sign-out. A refresh can run outside a loader (`refresh`, `dpopFetch`), where
// there is no request context and no address, so the port is on the client and gets a key.

import { decodeJwt } from 'jose';
import { OidcError } from './errors';
import { rateLimited, type SignInVerdict } from './limit';
import { s256 } from './seal';

/** Which call to the provider a session is about to make. Count them apart. */
export type SessionCall = 'refresh' | 'sign-out';

/**
 * How often one session may call the provider. `check` runs before the call;
 * count and answer. `session` is a stable, opaque key, the same across token
 * rotations and for a replayed cookie. Used by `oidcClient` and `clavixRoutes`
 * (`sessionLimit`); without it nothing is limited.
 */
export interface SessionLimit {
	check(visit: {
		/** SHA-256 of the issuer, the id token's `sub` and its `sid`, when it has one. */
		readonly session: string;
		readonly call: SessionCall;
	}): SignInVerdict | Promise<SignInVerdict>;
}

/** The key of the session whose sealed id token is `idToken`: no token, no subject in clear. */
function sessionKey(issuer: string, idToken: string): Promise<string> {
	const { sub, sid } = decodeJwt(idToken);
	// JSON keeps the parts apart, whatever they hold.
	return s256(
		JSON.stringify([issuer, sub, typeof sid === 'string' ? sid : null]),
	);
}

const MESSAGES: Record<SessionCall, string> = {
	refresh: 'too many refreshes of this session',
	'sign-out':
		'too many sign-outs of this session: its tokens were not revoked at the provider',
};

/**
 * The `rate-limited` error of a refused call, `undefined` when the session may
 * make it. What `check` throws is thrown.
 */
async function sessionRefusal(
	limit: SessionLimit,
	issuer: string,
	idToken: string,
	call: SessionCall,
): Promise<OidcError | undefined> {
	const session = await sessionKey(issuer, idToken);
	const verdict = await limit.check({ session, call });
	if (verdict.allowed === true) return undefined;
	return rateLimited(MESSAGES[call], verdict.retryAfterSeconds);
}

/**
 * Throws unless the session may refresh. Every failure here is transient, so
 * the session is kept: a `check` that throws is a `refresh-failed` outage.
 */
export async function admitRefresh(
	limit: SessionLimit,
	issuer: string,
	idToken: string,
): Promise<void> {
	let refusal: OidcError | undefined;
	try {
		refusal = await sessionRefusal(limit, issuer, idToken, 'refresh');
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
 * Whether sign-out may revoke the tokens; a refusal goes to `report`. A `check`
 * that throws lets it revoke: signing out safely matters more than the budget.
 */
export async function mayRevoke(
	limit: SessionLimit,
	issuer: string,
	idToken: string,
	report: (error: OidcError) => void,
): Promise<boolean> {
	let refusal: OidcError | undefined;
	try {
		refusal = await sessionRefusal(limit, issuer, idToken, 'sign-out');
	} catch {
		return true;
	}
	if (refusal) report(refusal);
	return refusal === undefined;
}
