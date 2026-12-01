import { useCallback, useEffect, useState } from 'react';
import {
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
	 * Asks for permission, then subscribes. Call it from a click: the
	 * permission prompt is requested inside this call and never on mount.
	 * Resolves with the subscription's `toJSON()` to send to the server, or
	 * `null` when the user did not grant permission.
	 */
	subscribe(vapidPublicKey: string): Promise<PushSubscriptionJson | null>;
	/** Unsubscribes; resolves with the endpoint to tell the server about, or `null` when there was no subscription. */
	unsubscribe(): Promise<string | null>;
}

const NONE: PushFacts = {
	hasServiceWorker: false,
	hasPushManager: false,
	hasNotification: false,
	ios: false,
	installedPwa: false,
	permission: 'default',
	subscribed: false,
	asking: false,
};

type Env = Omit<PushFacts, 'asking'>;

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

async function readEnv(): Promise<{
	env: Env;
	sub: PushSubscriptionJson | null;
}> {
	const hasServiceWorker = 'serviceWorker' in navigator;
	const hasPushManager = 'PushManager' in window;
	const hasNotification = typeof Notification !== 'undefined';
	let sub: PushSubscriptionJson | null = null;
	if (hasServiceWorker && hasPushManager) {
		try {
			const registration = await navigator.serviceWorker.getRegistration();
			const current = await registration?.pushManager.getSubscription();
			sub = current ? current.toJSON() : null;
		} catch {
			sub = null;
		}
	}
	return {
		sub,
		env: {
			hasServiceWorker,
			hasPushManager,
			hasNotification,
			ios: isIos(),
			installedPwa: isInstalled(),
			permission: hasNotification ? Notification.permission : 'default',
			subscribed: sub !== null,
		},
	};
}

/**
 * The page's side of Web Push: the derived `status` and `subscribe` /
 * `unsubscribe`. It never prompts on mount; `subscribe` asks for permission
 * only inside the call, so wire it to a click. On the server and while
 * hydrating the status is `unsupported` and nothing touches `window`; the
 * browser is read in an effect.
 */
export function usePushSubscription(): PushSubscriptionState {
	const [env, setEnv] = useState<Env>(NONE);
	const [subscription, setSubscription] = useState<PushSubscriptionJson | null>(
		null,
	);
	const [asking, setAsking] = useState(false);

	useEffect(() => {
		let live = true;
		readEnv().then(({ env: next, sub }) => {
			if (!live) return;
			setEnv(next);
			setSubscription(sub);
		});
		return () => {
			live = false;
		};
	}, []);

	const subscribe = useCallback(async (vapidPublicKey: string) => {
		setAsking(true);
		try {
			const permission = await Notification.requestPermission();
			setEnv((prev) => ({ ...prev, permission }));
			if (permission !== 'granted') return null;
			const registration = await navigator.serviceWorker.ready;
			const created = await registration.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: urlBase64ToBytes(vapidPublicKey),
			});
			const json = created.toJSON();
			setSubscription(json);
			return json;
		} finally {
			setAsking(false);
		}
	}, []);

	const unsubscribe = useCallback(async () => {
		const registration = await navigator.serviceWorker.getRegistration();
		const current = await registration?.pushManager.getSubscription();
		if (!current) {
			setSubscription(null);
			return null;
		}
		const { endpoint } = current;
		await current.unsubscribe();
		setSubscription(null);
		return endpoint;
	}, []);

	const status = derivePushStatus({
		...env,
		subscribed: subscription !== null,
		asking,
	});
	return {
		status,
		supported: status !== 'unsupported' && status !== 'install-required',
		permission: env.permission,
		installedPwa: env.installedPwa,
		subscription,
		subscribe,
		unsubscribe,
	};
}

/** Just the derived status, for a presentational opt-in card's `status` prop. */
export function usePushStatus(): PushStatus {
	return usePushSubscription().status;
}
