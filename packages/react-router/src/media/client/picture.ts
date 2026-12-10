/** The path of an account's picture, on the app's own origin. */
export const ACCOUNT_PICTURE_PATH = '/media/accounts';

/**
 * The `src` of an account's Clavix picture: `/media/accounts/<id>/picture?v=<version>`,
 * served by the app's `accountPictureRelay` route. The version (the profile's
 * `pictureVersion`) busts the cache when the picture changes. Never build
 * the path by hand.
 *
 * ```tsx
 * <Avatar src={accountPictureUrl(member.id, member.pictureVersion)} name={member.name} />
 * ```
 */
export function accountPictureUrl(
	accountId: string,
	pictureVersion: number | string = 0,
): string {
	return `${ACCOUNT_PICTURE_PATH}/${encodeURIComponent(accountId)}/picture?v=${encodeURIComponent(String(pictureVersion))}`;
}
