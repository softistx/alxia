import type { OidcErrorCode } from '../oidc';

/** What a refused sign-in stands for: a bounded set, so a crafted URL shows no free text. */
export type ClavixRefusal =
	'cancelled' | 'suspended' | 'expired' | 'down' | 'provider' | 'generic';

/** The refusals, in the order the catalogue lists them. */
export const CLAVIX_REFUSALS: readonly ClavixRefusal[] = [
	'cancelled',
	'suspended',
	'expired',
	'down',
	'provider',
	'generic',
];

/**
 * The kind of sentence an `OidcError` stands for. The issuer's `access_denied`
 * is a visitor who backed out (`cancelled`), unless its description says the
 * account or tenant is suspended; a spent or lost challenge is `expired`;
 * the issuer not answering (discovery, PAR, the token endpoint) is `down`;
 * any other `error` it sends is `provider`; the rest (a state, issuer or
 * token that does not check out) is `generic`.
 */
export function clavixRefusalOf(
	code: OidcErrorCode,
	message: string,
): ClavixRefusal {
	switch (code) {
		case 'provider-error':
			if (/suspend|disabled|inactive|deactivat/i.test(message)) {
				return 'suspended';
			}
			return /access_denied/i.test(message) ? 'cancelled' : 'provider';
		case 'challenge-expired':
		case 'missing-challenge':
			return 'expired';
		case 'discovery-failed':
		case 'par-failed':
		case 'token-exchange-failed':
		case 'rate-limited':
			return 'down';
		default:
			return 'generic';
	}
}

/**
 * Whether the visitor cannot fix a refusal by trying again, so the support
 * needs its reference. A cancel, an expired challenge or a service that is
 * down are theirs to retry: no reference.
 */
export const needsReference = (kind: ClavixRefusal): boolean =>
	kind === 'suspended' || kind === 'provider' || kind === 'generic';

/** Eight random bytes by default; a test passes its own. */
const randomBytes = (count: number) =>
	crypto.getRandomValues(new Uint8Array(count));

/**
 * A short code (`K7QM-2XPD`) the visitor can quote to the support: the
 * server's log holds it beside the refusal. No ambiguous character (no `0`,
 * `O`, `1`, `I`).
 */
export function supportReference(
	bytes: (count: number) => Uint8Array = randomBytes,
): string {
	// 32 characters: the low five bits of a byte pick one, with no bias.
	const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	let out = '';
	for (const byte of bytes(8)) out += alphabet[byte & 31];
	return `${out.slice(0, 4)}-${out.slice(4)}`;
}

/** A reference as {@link supportReference} makes it. */
export const isSupportReference = (value: string | null): value is string =>
	value !== null && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(value);
