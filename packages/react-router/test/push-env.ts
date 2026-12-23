import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { PushSubscriptionState } from '../src/pwa/react/push-store';
import { usePushSubscription } from '../src/pwa/react/use-push-subscription';

const globals = globalThis as Record<string, unknown>;
const KEYS = [
	'window',
	'document',
	'navigator',
	'Notification',
	'HTMLElement',
	'Node',
];
const saved = new Map<string, PropertyDescriptor | undefined>();

function set(key: string, value: unknown) {
	if (!saved.has(key)) {
		saved.set(key, Object.getOwnPropertyDescriptor(globals, key));
	}
	Object.defineProperty(globals, key, {
		value,
		configurable: true,
		writable: true,
	});
}

export interface PushEnvOptions {
	permission?: 'default' | 'granted' | 'denied';
	request?: 'granted' | 'denied';
	/** An existing subscription, made with this key (bytes), or any key when `true`. */
	existing?: boolean | Uint8Array;
	/** The browser does not expose a subscription's `applicationServerKey`. */
	hideKey?: boolean;
	ios?: boolean;
	standalone?: boolean;
	pushManager?: boolean;
	noRegistration?: boolean;
	/** The first `getSubscription()` waits for `release()`. */
	holdFirstRead?: boolean;
	/** The first `subscribe()` throws an InvalidStateError. */
	invalidState?: boolean;
	permissions?: boolean;
}

export function installPushEnv(options: PushEnvOptions = {}) {
	const calls = {
		subscribe: [] as unknown[],
		requested: 0,
		unsubscribed: 0,
		registrationReads: 0,
	};
	let release: () => void = () => {};
	let held = options.holdFirstRead
		? new Promise<void>((resolve) => {
				release = resolve;
			})
		: undefined;
	const made = (endpoint: string, key?: Uint8Array) => ({
		endpoint,
		options: {
			applicationServerKey: key && !options.hideKey ? key.buffer : null,
		},
		toJSON: () => ({ endpoint }),
		unsubscribe: async () => {
			calls.unsubscribed++;
			current = null;
			return true;
		},
	});
	let current: ReturnType<typeof made> | null = options.existing
		? made(
				'https://push.test/old',
				options.existing instanceof Uint8Array
					? options.existing
					: new Uint8Array([9, 9]),
			)
		: null;
	let invalid = options.invalidState === true;
	const pushManager = {
		getSubscription: async () => {
			const wait = held;
			held = undefined;
			if (wait) await wait;
			return current;
		},
		subscribe: async (init: { applicationServerKey: Uint8Array }) => {
			calls.subscribe.push(init);
			if (invalid) {
				invalid = false;
				throw Object.assign(new Error('mismatch'), {
					name: 'InvalidStateError',
				});
			}
			current = made('https://push.test/new', init.applicationServerKey);
			return current;
		},
	};
	const registration = { pushManager };
	const status = { onchange: null as null | (() => void) };
	const nav: Record<string, unknown> = {
		userAgent: options.ios ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' : 'x',
		serviceWorker: {
			getRegistration: async () => {
				calls.registrationReads++;
				return options.noRegistration ? undefined : registration;
			},
		},
	};
	if (options.permissions) {
		nav['permissions'] = { query: async () => status };
	}
	if (options.standalone) nav['standalone'] = true;
	const dom = new Window({ url: 'https://app.test/' });
	const win = dom as unknown as Record<string, unknown>;
	win['matchMedia'] = () => ({ matches: options.standalone === true });
	if (options.pushManager !== false) win['PushManager'] = class {};
	const notification = Object.assign(async () => undefined, {
		permission: options.permission ?? 'default',
		requestPermission: async () => {
			calls.requested++;
			const answer = options.request ?? 'granted';
			notification.permission = answer;
			return answer;
		},
	});
	set('window', win);
	set('document', win['document']);
	set('HTMLElement', win['HTMLElement']);
	set('Node', win['Node']);
	set('navigator', nav);
	set('Notification', notification);
	globals['IS_REACT_ACT_ENVIRONMENT'] = true;
	return {
		calls,
		release: () => release(),
		/** Simulates the user changing the permission in the browser's settings. */
		setPermission: (value: 'default' | 'granted' | 'denied') => {
			notification.permission = value;
		},
		status,
		document: win['document'] as Document,
		win,
		/** Mounts a component that calls `usePushSubscription`. */
		async mount() {
			const probe: { state?: PushSubscriptionState } = {};
			function Page() {
				probe.state = usePushSubscription();
				return null;
			}
			const root = createRoot(
				(win['document'] as Document).createElement('div'),
			);
			await act(async () => {
				root.render(createElement(Page));
			});
			return {
				get state() {
					return probe.state as PushSubscriptionState;
				},
				unmount: () => act(async () => root.unmount()),
			};
		},
	};
}

export function restorePushEnv() {
	for (const key of KEYS) {
		const before = saved.get(key);
		if (before) Object.defineProperty(globals, key, before);
		else delete globals[key];
	}
	saved.clear();
	globals['IS_REACT_ACT_ENVIRONMENT'] = undefined;
}
