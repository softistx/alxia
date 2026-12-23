/** Where the push flow stands, as an opt-in card shows it. */
export type PushStatus =
	/** Can be asked for: permission not decided, or granted with no subscription yet. */
	| 'available'
	/** `subscribe()` is running: the permission prompt or the subscription is pending. */
	| 'asking'
	/** Permission granted and this browser holds a subscription. */
	| 'granted'
	/** The user blocked notifications; only the browser's settings can undo it. */
	| 'denied'
	/** iOS outside an installed PWA: add the app to the home screen first. */
	| 'install-required'
	/** No service worker, no Push API or no Notification API. */
	| 'unsupported';

export type PushPermission = 'default' | 'granted' | 'denied';

/** What `derivePushStatus` reads: plain facts, no browser objects. */
export interface PushFacts {
	hasServiceWorker: boolean;
	hasPushManager: boolean;
	hasNotification: boolean;
	ios: boolean;
	installedPwa: boolean;
	permission: PushPermission;
	subscribed: boolean;
	asking: boolean;
}

/** The status for the facts; pure. */
export function derivePushStatus(facts: PushFacts): PushStatus {
	if (facts.ios && !facts.installedPwa && !facts.hasPushManager) {
		return 'install-required';
	}
	if (
		!facts.hasServiceWorker ||
		!facts.hasPushManager ||
		!facts.hasNotification
	) {
		return 'unsupported';
	}
	if (facts.asking) return 'asking';
	if (facts.permission === 'denied') return 'denied';
	if (facts.permission === 'granted' && facts.subscribed) return 'granted';
	return 'available';
}

/** A base64url VAPID public key as the bytes `applicationServerKey` takes. */
export function urlBase64ToBytes(value: string): Uint8Array<ArrayBuffer> {
	const padded = value
		.replace(/-/g, '+')
		.replace(/_/g, '/')
		.padEnd(Math.ceil(value.length / 4) * 4, '=');
	const raw = atob(padded);
	const bytes = new Uint8Array(raw.length);
	for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
	return bytes;
}

/** Bytes as base64url without padding, the form of a VAPID public key. */
export function bytesToUrlBase64(value: ArrayBuffer): string {
	let raw = '';
	for (const byte of new Uint8Array(value)) raw += String.fromCharCode(byte);
	return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** What `compareVapidKeys` answers. */
export type VapidKeyMatch = 'same' | 'other' | 'unknown';

/**
 * Whether a subscription's `applicationServerKey` is the server's VAPID public
 * key; pure. Padding and the base64 or base64url alphabet make no difference.
 * `'unknown'` when either key is missing or empty, so a browser that does not
 * expose the subscription's key is never reported as holding another one.
 */
export function compareVapidKeys(
	applicationServerKey: string | null | undefined,
	vapidPublicKey: string | null | undefined,
): VapidKeyMatch {
	const normalize = (value: string | null | undefined) =>
		(value ?? '')
			.trim()
			.replace(/\+/g, '-')
			.replace(/\//g, '_')
			.replace(/=+$/, '');
	const current = normalize(applicationServerKey);
	const expected = normalize(vapidPublicKey);
	if (!current || !expected) return 'unknown';
	return current === expected ? 'same' : 'other';
}
