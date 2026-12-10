const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * The `pictureVersion` of an account: a short, stable, URL-safe hash of the
 * identity provider's picture URL, to pass as the second argument of
 * `accountPictureUrl(accountId, pictureVersion)`
 * (`@softistx/alxia-react-router/media/client`). The URL changes when the
 * picture does, so the version busts the year-long cache then and only then.
 *
 * `null` or `undefined` (no picture) gives `null`. Otherwise the result is the
 * 32-bit FNV-1a hash of the URL's UTF-8 bytes in decimal: 1 to 10 digits, the
 * exact shape the picture route and the BFF relay accept for `v`
 * (`/^\d{1,10}$/`). It is synchronous (no `await` in a resolver) and has no
 * dependency. It is a cache key, not a security token.
 *
 * ```ts
 * // API resolver
 * pictureVersion: pictureVersionOf(user.picture);
 * // UI
 * <Avatar src={accountPictureUrl(member.id, member.pictureVersion ?? undefined)} name={member.name} />
 * ```
 */
export function pictureVersionOf(
	pictureUrl: string | null | undefined,
): string | null {
	if (pictureUrl === null || pictureUrl === undefined) return null;
	let hash = FNV_OFFSET;
	for (const byte of new TextEncoder().encode(pictureUrl)) {
		hash = Math.imul(hash ^ byte, FNV_PRIME) >>> 0;
	}
	return String(hash);
}
