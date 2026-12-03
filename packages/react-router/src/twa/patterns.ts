/** The shape of an Android application id: dot-separated segments. */
export const PACKAGE_NAME_PATTERN =
	/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;

/**
 * A SHA-256 certificate fingerprint: 32 bytes as colon-separated uppercase
 * hex pairs, as `keytool -list -v` and the Play Console print it.
 */
export const FINGERPRINT_PATTERN = /^[0-9A-F]{2}(?::[0-9A-F]{2}){31}$/;
