import {
	bytesToUrlBase64,
	derivePushStatus,
	type PushFacts,
	type PushPermission,
	type PushStatus,
	urlBase64ToBytes,
} from './push-status';

/** `PushSubscription.toJSON()`: what the app sends to its server. */
export interface PushSubscriptionJson {
	endpoint?: string;
	expirationTime?: number | null;
	keys?: Record<string, string>;
}

export interface PushSubscriptionState {
	/** The derived status (`available`, `asking`, `granted`, …). */
	status: PushStatus;
	/** Whether this browser can do Web Push at all (`status` is neither `unsupported` nor `install-required`). */
	supported: boolean;
	/** `Notification.permission`; `'default'` until the browser is read. */
	permission: PushPermission;
	/** Whether the page runs as an installed app (`display-mode: standalone`). */
	installedPwa: boolean;
	/** The current subscription's `toJSON()`, or `null`. */
	subscription: PushSubscriptionJson | null;
	/**
	 * The VAPID public key the current subscription was made with, base64url
	 * without padding, to compare with the server's (`compareVapidKeys`);
	 * `null` when there is no subscription or the browser does not expose
	 * `options.applicationServerKey`.
	 */
	applicationServerKey: string | null;
	/**
	 * The endpoint of an older subscription the last `subscribe()` replaced
	 * (made with another VAPID key), so the app can tell its server to drop it;
	 * `null` otherwise.
	 */
	replaced: string | null;
	/**
	 * Asks for permission, then subscribes. Call it from a click: the
	 * permission prompt is requested inside this call and never on mount.
	 * Resolves with the subscription's `toJSON()` to send to the server, `null`
	 * when the user did not grant permission or the browser has no Web Push, and
	 * rejects with an error when no service worker is registered (checked before
	 * the prompt). A second call while one runs returns the same promise. A
	 * subscription made with another VAPID key is replaced (see `replaced`).
	 */
	subscribe(vapidPublicKey: string): Promise<PushSubscriptionJson | null>;
	/** Unsubscribes; resolves with the endpoint to tell the server about, or `null` when there was no subscription or no Web Push. */
	unsubscribe(): Promise<string | null>;
}

type Env = Omit<PushFacts, 'asking'>;

const NONE: Env = {
	hasServiceWorker: false,
	hasPushManager: false,
	hasNotification: false,
	ios: false,
	installedPwa: false,
	permission: 'default',
	subscribed: false,
};

function isIos(): boolean {
	const ua = navigator.userAgent ?? '';
	return (
		/iPad|iPhone|iPod/.test(ua) ||
		(navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1)
	);
}

function isInstalled(): boolean {
	const standalone = (navigator as { standalone?: boolean }).standalone;
	return (
		standalone === true ||
		(typeof window.matchMedia === 'function' &&
			window.matchMedia('(display-mode: standalone)').matches)
	);
}

function capabilities() {
	return {
		hasServiceWorker: 'serviceWorker' in navigator,
		hasPushManager: 'PushManager' in window,
		hasNotification: typeof Notification !== 'undefined',
	};
}

/** The browser's subscription as the store holds it: its JSON and its key, always together. */
interface Held {
	json: PushSubscriptionJson;
	key: string | null;
}

function hold(subscription: PushSubscription): Held {
	const key = subscription.options?.applicationServerKey;
	return {
		json: subscription.toJSON(),
		key: key ? bytesToUrlBase64(key) : null,
	};
}

async function readEnv(): Promise<{ env: Env; held: Held | null }> {
	const caps = capabilities();
	let held: Held | null = null;
	if (caps.hasServiceWorker && caps.hasPushManager) {
		try {
			const registration = await navigator.serviceWorker.getRegistration();
			const current = await registration?.pushManager.getSubscription();
			held = current ? hold(current) : null;
		} catch {
			held = null;
		}
	}
	return {
		held,
		env: {
			...caps,
			ios: isIos(),
			installedPwa: isInstalled(),
			permission: caps.hasNotification ? Notification.permission : 'default',
			subscribed: held !== null,
		},
	};
}

function sameKey(current: ArrayBuffer | null | undefined, bytes: Uint8Array) {
	if (!current) return false;
	const a = new Uint8Array(current);
	return a.length === bytes.length && a.every((value, i) => value === bytes[i]);
}

/**
 * The page's one Web Push state, shared by every `usePushSubscription` and
 * `usePushStatus`. It reads the browser while something listens, never
 * during render, and re-reads when the tab shows again or the permission
 * changes. Exported for specs; the page uses `pushStore`.
 */
export function createPushStore() {
	let env: Env = NONE;
	let held: Held | null = null;
	let asking = false;
	let replaced: string | null = null;
	/** Bumped by every subscribe and unsubscribe, so an older read never overwrites their result. */
	let version = 0;
	let inflight: Promise<PushSubscriptionJson | null> | null = null;
	const listeners = new Set<() => void>();
	let detach: (() => void) | undefined;

	let snapshot: PushSubscriptionState;
	const build = (): PushSubscriptionState => {
		const status = derivePushStatus({
			...env,
			subscribed: held !== null,
			asking,
		});
		return {
			status,
			supported: status !== 'unsupported' && status !== 'install-required',
			permission: env.permission,
			installedPwa: env.installedPwa,
			subscription: held?.json ?? null,
			applicationServerKey: held?.key ?? null,
			replaced,
			subscribe,
			unsubscribe,
		};
	};
	const publish = () => {
		snapshot = build();
		for (const listener of listeners) listener();
	};

	async function refresh() {
		const started = version;
		const read = await readEnv();
		if (started !== version) return;
		env = read.env;
		held = read.held;
		publish();
	}

	async function run(vapidPublicKey: string) {
		const caps = capabilities();
		if (
			!caps.hasServiceWorker ||
			!caps.hasPushManager ||
			!caps.hasNotification
		) {
			return null;
		}
		// Before the prompt: a user must not be asked for nothing.
		const registration = await navigator.serviceWorker.getRegistration();
		if (!registration) {
			throw new Error(
				'usePushSubscription: no service worker is registered; register the service worker first',
			);
		}
		const permission = await Notification.requestPermission();
		env = { ...env, permission };
		if (permission !== 'granted') return null;
		const bytes = urlBase64ToBytes(vapidPublicKey);
		const { pushManager } = registration;
		const existing = await pushManager.getSubscription();
		let old: string | null = null;
		if (existing) {
			const same = sameKey(existing.options?.applicationServerKey, bytes);
			if (same) {
				held = hold(existing);
				return held.json;
			}
			old = existing.endpoint;
			await existing.unsubscribe();
		}
		const init = { userVisibleOnly: true, applicationServerKey: bytes };
		let created: PushSubscription;
		try {
			created = await pushManager.subscribe(init);
		} catch (error) {
			if ((error as { name?: string }).name !== 'InvalidStateError')
				throw error;
			const stale = await pushManager.getSubscription();
			if (stale) {
				old ??= stale.endpoint;
				await stale.unsubscribe();
			}
			created = await pushManager.subscribe(init);
		}
		replaced = old;
		held = hold(created);
		return held.json;
	}

	function subscribe(vapidPublicKey: string) {
		if (inflight) return inflight;
		version++;
		asking = true;
		replaced = null;
		publish();
		const promise = run(vapidPublicKey).finally(() => {
			version++;
			asking = false;
			inflight = null;
			publish();
		});
		inflight = promise;
		return promise;
	}

	async function unsubscribe() {
		const caps = capabilities();
		if (!caps.hasServiceWorker || !caps.hasPushManager) return null;
		version++;
		try {
			const registration = await navigator.serviceWorker.getRegistration();
			const current = await registration?.pushManager.getSubscription();
			if (!current) {
				held = null;
				return null;
			}
			const { endpoint } = current;
			await current.unsubscribe();
			held = null;
			return endpoint;
		} finally {
			version++;
			publish();
		}
	}

	function attach() {
		void refresh();
		const onVisible = () => {
			if (document.visibilityState !== 'hidden') void refresh();
		};
		document.addEventListener('visibilitychange', onVisible);
		let status: { onchange: unknown } | undefined;
		let attached = true;
		try {
			void navigator.permissions
				?.query({ name: 'notifications' })
				.then((result) => {
					if (!attached) return;
					status = result;
					result.onchange = () => void refresh();
				})
				.catch(() => undefined);
		} catch {
			// `notifications` is not a queryable permission here.
		}
		return () => {
			attached = false;
			document.removeEventListener('visibilitychange', onVisible);
			if (status) status.onchange = null;
		};
	}

	snapshot = build();
	const server = snapshot;
	return {
		subscribe(listener: () => void) {
			if (listeners.size === 0) detach = attach();
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
				if (listeners.size === 0) {
					detach?.();
					detach = undefined;
				}
			};
		},
		getSnapshot: () => snapshot,
		getServerSnapshot: () => server,
	};
}

/** The page's one store. */
export const pushStore = createPushStore();
