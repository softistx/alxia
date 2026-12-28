import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** `<invitationId>.<secret>`: 32 random bytes, of which only the hash is stored. */
export function newToken(invitationId: string) {
	const secret = randomBytes(32).toString('base64url');
	return { token: `${invitationId}.${secret}`, tokenHash: hashOf(secret) };
}

const hashOf = (secret: string) =>
	createHash('sha256').update(secret).digest('hex');

/** An id as either store makes it: 24 hex characters, or a lowercase uuid. */
const TOKEN =
	/^([0-9a-f]{24}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/;

/** The two halves of a token, or `null` when it is not one of ours. */
export function parseToken(token: string) {
	const found = TOKEN.exec(token);
	const [, invitationId, secret] = found ?? [];
	if (invitationId === undefined || secret === undefined) return null;
	return { invitationId, secret };
}

/** Whether `secret` hashes to `tokenHash`, in constant time. */
export function secretMatches(secret: string, tokenHash: string): boolean {
	const given = Buffer.from(hashOf(secret));
	const stored = Buffer.from(tokenHash);
	return given.length === stored.length && timingSafeEqual(given, stored);
}
