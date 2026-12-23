import { afterEach, describe, expect, test } from 'bun:test';
import { act, createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { installPushEnv, restorePushEnv } from '../../../test/push-env';
import {
	compareVapidKeys,
	derivePushStatus,
	type PushStatus,
	urlBase64ToBytes,
	type VapidKeyMatch,
} from './push-status';
import { usePushSubscription } from './use-push-subscription';

const globals = globalThis as Record<string, unknown>;

afterEach(restorePushEnv);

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

test.each([
	['_-8', '_-8', 'same'],
	['_-8', '_-8=', 'same'],
	['_-8', '/+8=', 'same'],
	['_-8', ' _-8\n', 'same'],
	['_-8', 'CQk', 'other'],
	[null, '_-8', 'unknown'],
	[undefined, '_-8', 'unknown'],
	['_-8', '', 'unknown'],
	['_-8', undefined, 'unknown'],
])('compareVapidKeys(%p, %p) is %s', (current, server, expected) => {
	expect(compareVapidKeys(current, server)).toBe(expected as VapidKeyMatch);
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

describe('applicationServerKey', () => {
	const server = new Uint8Array([255, 239]);

	test('is null with no subscription', async () => {
		const env = installPushEnv();
		const page = await env.mount();
		expect(page.state.applicationServerKey).toBeNull();
		await page.unmount();
	});

	test('is read on mount, base64url without padding', async () => {
		const env = installPushEnv({ permission: 'granted', existing: server });
		const page = await env.mount();
		expect(page.state.applicationServerKey).toBe('_-8');
		await page.unmount();
	});

	test('tells a subscription made with another key on mount', async () => {
		const env = installPushEnv({ permission: 'granted', existing: true });
		const page = await env.mount();
		expect(page.state.status).toBe('granted');
		expect(compareVapidKeys(page.state.applicationServerKey, '_-8')).toBe(
			'other',
		);
		expect(env.calls.unsubscribed).toBe(0);
		await page.unmount();
	});

	test('is null where the browser does not expose it', async () => {
		const env = installPushEnv({
			permission: 'granted',
			existing: true,
			hideKey: true,
		});
		const page = await env.mount();
		expect(page.state.subscription).not.toBeNull();
		expect(page.state.applicationServerKey).toBeNull();
		await page.unmount();
	});

	test('follows subscribe and unsubscribe', async () => {
		const env = installPushEnv({ permission: 'granted', existing: true });
		const page = await env.mount();
		await act(async () => {
			await page.state.subscribe('_-8');
		});
		expect(page.state.applicationServerKey).toBe('_-8');
		await act(async () => {
			await page.state.unsubscribe();
		});
		expect(page.state.applicationServerKey).toBeNull();
		await page.unmount();
	});

	test('is read again when the tab shows', async () => {
		const env = installPushEnv({ permission: 'granted', existing: server });
		const page = await env.mount();
		await act(async () => {
			const registration = await navigator.serviceWorker.getRegistration();
			const current = await registration?.pushManager.getSubscription();
			await current?.unsubscribe();
			const Event = env.win['Event'] as typeof globalThis.Event;
			env.document.dispatchEvent(new Event('visibilitychange'));
		});
		expect(page.state.applicationServerKey).toBeNull();
		await page.unmount();
	});
});

describe('usePushSubscription', () => {
	test('does not prompt on mount and is available', async () => {
		const env = installPushEnv();
		const page = await env.mount();
		expect(env.calls.requested).toBe(0);
		expect(page.state.status).toBe('available');
		expect(page.state.supported).toBe(true);
		expect(page.state.subscription).toBeNull();
		await page.unmount();
	});

	test('reports an existing subscription as granted', async () => {
		const env = installPushEnv({ permission: 'granted', existing: true });
		const page = await env.mount();
		expect(page.state.status).toBe('granted');
		expect(page.state.subscription).toEqual({
			endpoint: 'https://push.test/old',
		});
		await page.unmount();
	});

	test('subscribe asks, subscribes with the decoded key and returns toJSON', async () => {
		const env = installPushEnv();
		const page = await env.mount();
		let json: unknown;
		await act(async () => {
			json = await page.state.subscribe('_-8');
		});
		expect(env.calls.requested).toBe(1);
		const init = env.calls.subscribe[0] as {
			userVisibleOnly: boolean;
			applicationServerKey: Uint8Array;
		};
		expect(init.userVisibleOnly).toBe(true);
		expect([...init.applicationServerKey]).toEqual([255, 239]);
		expect(json).toEqual({ endpoint: 'https://push.test/new' });
		expect(page.state.status).toBe('granted');
		expect(page.state.replaced).toBeNull();
		await page.unmount();
	});

	test('a refused permission subscribes nothing and is denied', async () => {
		const env = installPushEnv({ request: 'denied' });
		const page = await env.mount();
		let json: unknown = 'unset';
		await act(async () => {
			json = await page.state.subscribe('_-8');
		});
		expect(json).toBeNull();
		expect(env.calls.subscribe).toEqual([]);
		expect(page.state.status).toBe('denied');
		await page.unmount();
	});

	test('permission denied at mount is denied', async () => {
		const env = installPushEnv({ permission: 'denied' });
		const page = await env.mount();
		expect(page.state.status).toBe('denied');
		await page.unmount();
	});

	test('unsubscribe returns the endpoint', async () => {
		const env = installPushEnv({ permission: 'granted', existing: true });
		const page = await env.mount();
		let endpoint: unknown;
		await act(async () => {
			endpoint = await page.state.unsubscribe();
		});
		expect(endpoint).toBe('https://push.test/old');
		expect(env.calls.unsubscribed).toBe(1);
		expect(page.state.subscription).toBeNull();
		expect(page.state.status).toBe('available');
		await page.unmount();
	});

	test('unsubscribe with no subscription returns null', async () => {
		const env = installPushEnv();
		const page = await env.mount();
		let endpoint: unknown = 'unset';
		await act(async () => {
			endpoint = await page.state.unsubscribe();
		});
		expect(endpoint).toBeNull();
		await page.unmount();
	});

	test('iOS outside an installed PWA is install-required', async () => {
		const env = installPushEnv({ ios: true, pushManager: false });
		const page = await env.mount();
		expect(page.state.status).toBe('install-required');
		expect(page.state.supported).toBe(false);
		expect(page.state.installedPwa).toBe(false);
		await page.unmount();
	});

	test('an installed iOS PWA can be asked', async () => {
		const env = installPushEnv({ ios: true, standalone: true });
		const page = await env.mount();
		expect(page.state.status).toBe('available');
		expect(page.state.installedPwa).toBe(true);
		await page.unmount();
	});

	test('subscribe and unsubscribe resolve null where Web Push is unsupported', async () => {
		const env = installPushEnv({ pushManager: false });
		const page = await env.mount();
		expect(page.state.status).toBe('unsupported');
		let results: unknown[] = [];
		await act(async () => {
			results = [
				await page.state.subscribe('_-8'),
				await page.state.unsubscribe(),
			];
		});
		expect(results).toEqual([null, null]);
		expect(env.calls.requested).toBe(0);
		await page.unmount();
	});
});
