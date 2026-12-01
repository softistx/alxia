import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
	derivePushStatus,
	type PushStatus,
	urlBase64ToBytes,
} from './push-status';
import {
	type PushSubscriptionState,
	usePushSubscription,
} from './use-push-subscription';

const globals = globalThis as Record<string, unknown>;
const KEYS = [
	'window',
	'document',
	'navigator',
	'Notification',
	'HTMLElement',
	'Node',
];
let container: HTMLElement;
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

interface Setup {
	permission?: 'default' | 'granted' | 'denied';
	request?: 'granted' | 'denied';
	existing?: boolean;
	ios?: boolean;
	standalone?: boolean;
	pushManager?: boolean;
}

function install(options: Setup = {}) {
	const calls = { subscribe: [] as unknown[], requested: 0, unsubscribed: 0 };
	let current: unknown = options.existing
		? {
				endpoint: 'https://push.test/old',
				toJSON: () => ({ endpoint: 'https://push.test/old' }),
				unsubscribe: async () => {
					calls.unsubscribed++;
					current = null;
					return true;
				},
			}
		: null;
	const pushManager = {
		getSubscription: async () => current,
		subscribe: async (init: unknown) => {
			calls.subscribe.push(init);
			current = {
				endpoint: 'https://push.test/new',
				toJSON: () => ({
					endpoint: 'https://push.test/new',
					keys: { p256dh: 'p', auth: 'a' },
				}),
				unsubscribe: async () => true,
			};
			return current;
		},
	};
	const registration = { pushManager };
	const nav: Record<string, unknown> = {
		userAgent: options.ios ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' : 'x',
		serviceWorker: {
			getRegistration: async () => registration,
			ready: Promise.resolve(registration),
		},
	};
	if (options.standalone) nav['standalone'] = true;
	const dom = new Window({ url: 'https://app.test/' });
	const win = dom as unknown as Record<string, unknown>;
	win['matchMedia'] = () => ({ matches: options.standalone === true });
	if (options.pushManager !== false) {
		win['PushManager'] = class {};
	}
	set('window', win);
	set('document', win['document']);
	set('HTMLElement', win['HTMLElement']);
	set('Node', win['Node']);
	container = (win['document'] as Document).createElement('div');
	set('navigator', nav);
	set(
		'Notification',
		Object.assign(async () => undefined, {
			permission: options.permission ?? 'default',
			requestPermission: async () => {
				calls.requested++;
				return options.request ?? 'granted';
			},
		}),
	);
	return calls;
}

async function mount() {
	const probe: { state?: PushSubscriptionState } = {};
	function Page() {
		probe.state = usePushSubscription();
		return null;
	}
	const root = createRoot(container);
	await act(async () => {
		root.render(createElement(Page));
	});
	return {
		get state() {
			return probe.state as PushSubscriptionState;
		},
		root,
	};
}

beforeEach(() => {
	globals['IS_REACT_ACT_ENVIRONMENT'] = true;
});

afterEach(() => {
	for (const key of KEYS) {
		const before = saved.get(key);
		if (before) Object.defineProperty(globals, key, before);
		else delete globals[key];
	}
	saved.clear();
	globals['IS_REACT_ACT_ENVIRONMENT'] = undefined;
});

describe('derivePushStatus', () => {
	const base = {
		hasServiceWorker: true,
		hasPushManager: true,
		hasNotification: true,
		ios: false,
		installedPwa: false,
		permission: 'default' as const,
		subscribed: false,
		asking: false,
	};
	test.each([
		[{}, 'available'],
		[{ asking: true }, 'asking'],
		[{ permission: 'denied' as const }, 'denied'],
		[{ permission: 'granted' as const }, 'available'],
		[{ permission: 'granted' as const, subscribed: true }, 'granted'],
		[{ hasPushManager: false }, 'unsupported'],
		[{ hasServiceWorker: false }, 'unsupported'],
		[{ ios: true, hasPushManager: false }, 'install-required'],
		[{ ios: true, installedPwa: true, hasPushManager: false }, 'unsupported'],
		[{ ios: true, installedPwa: true }, 'available'],
	])('%p is %s', (patch, expected) => {
		expect(derivePushStatus({ ...base, ...patch })).toBe(
			expected as PushStatus,
		);
	});
});

test('urlBase64ToBytes reads base64url', () => {
	expect([...urlBase64ToBytes('_-8')]).toEqual([255, 239]);
});

test('renders on the server with no window, unsupported', () => {
	delete globals['window'];
	const html = renderToString(
		createElement(() => {
			const s = usePushSubscription();
			return createElement('p', null, `${s.status}/${s.supported}`);
		}),
	);
	expect(html).toBe('<p>unsupported/false</p>');
});

describe('usePushSubscription', () => {
	test('does not prompt on mount and is available', async () => {
		const calls = install();
		const page = await mount();
		expect(calls.requested).toBe(0);
		expect(page.state.status).toBe('available');
		expect(page.state.supported).toBe(true);
		expect(page.state.subscription).toBeNull();
		await act(async () => page.root.unmount());
	});

	test('reports an existing subscription as granted', async () => {
		install({ permission: 'granted', existing: true });
		const page = await mount();
		expect(page.state.status).toBe('granted');
		expect(page.state.subscription).toEqual({
			endpoint: 'https://push.test/old',
		});
		await act(async () => page.root.unmount());
	});

	test('subscribe asks, subscribes with the decoded key and returns toJSON', async () => {
		const calls = install();
		const page = await mount();
		let json: unknown;
		await act(async () => {
			json = await page.state.subscribe('_-8');
		});
		expect(calls.requested).toBe(1);
		const init = calls.subscribe[0] as {
			userVisibleOnly: boolean;
			applicationServerKey: Uint8Array;
		};
		expect(init.userVisibleOnly).toBe(true);
		expect([...init.applicationServerKey]).toEqual([255, 239]);
		expect(json).toEqual({
			endpoint: 'https://push.test/new',
			keys: { p256dh: 'p', auth: 'a' },
		});
		expect(page.state.status).toBe('granted');
		await act(async () => page.root.unmount());
	});

	test('a refused permission subscribes nothing and is denied', async () => {
		const calls = install({ request: 'denied' });
		const page = await mount();
		let json: unknown = 'unset';
		await act(async () => {
			json = await page.state.subscribe('_-8');
		});
		expect(json).toBeNull();
		expect(calls.subscribe).toEqual([]);
		expect(page.state.status).toBe('denied');
		await act(async () => page.root.unmount());
	});

	test('permission denied at mount is denied', async () => {
		install({ permission: 'denied' });
		const page = await mount();
		expect(page.state.status).toBe('denied');
		await act(async () => page.root.unmount());
	});

	test('unsubscribe returns the endpoint', async () => {
		const calls = install({ permission: 'granted', existing: true });
		const page = await mount();
		let endpoint: unknown;
		await act(async () => {
			endpoint = await page.state.unsubscribe();
		});
		expect(endpoint).toBe('https://push.test/old');
		expect(calls.unsubscribed).toBe(1);
		expect(page.state.subscription).toBeNull();
		expect(page.state.status).toBe('available');
		await act(async () => page.root.unmount());
	});

	test('unsubscribe with no subscription returns null', async () => {
		install();
		const page = await mount();
		let endpoint: unknown = 'unset';
		await act(async () => {
			endpoint = await page.state.unsubscribe();
		});
		expect(endpoint).toBeNull();
		await act(async () => page.root.unmount());
	});

	test('iOS outside an installed PWA is install-required', async () => {
		install({ ios: true, pushManager: false });
		const page = await mount();
		expect(page.state.status).toBe('install-required');
		expect(page.state.supported).toBe(false);
		expect(page.state.installedPwa).toBe(false);
		await act(async () => page.root.unmount());
	});

	test('an installed iOS PWA can be asked', async () => {
		install({ ios: true, standalone: true });
		const page = await mount();
		expect(page.state.status).toBe('available');
		expect(page.state.installedPwa).toBe(true);
		await act(async () => page.root.unmount());
	});
});
