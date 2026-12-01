import { afterEach, describe, expect, test } from 'bun:test';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { installPushEnv, restorePushEnv } from '../../../test/push-env';
import { usePushStatus, usePushSubscription } from './use-push-subscription';

afterEach(restorePushEnv);

const KEY = '_-8';
const KEY_BYTES = new Uint8Array([255, 239]);

describe('a subscription made with another VAPID key', () => {
	test('is unsubscribed, replaced, and its endpoint exposed', async () => {
		const env = installPushEnv({ permission: 'granted', existing: true });
		const page = await env.mount();
		let json: unknown;
		await act(async () => {
			json = await page.state.subscribe(KEY);
		});
		expect(env.calls.unsubscribed).toBe(1);
		expect(json).toEqual({ endpoint: 'https://push.test/new' });
		expect(page.state.replaced).toBe('https://push.test/old');
		await page.unmount();
	});

	test('with the same key is kept as it is', async () => {
		const env = installPushEnv({ permission: 'granted', existing: KEY_BYTES });
		const page = await env.mount();
		let json: unknown;
		await act(async () => {
			json = await page.state.subscribe(KEY);
		});
		expect(env.calls.unsubscribed).toBe(0);
		expect(env.calls.subscribe).toEqual([]);
		expect(json).toEqual({ endpoint: 'https://push.test/old' });
		expect(page.state.replaced).toBeNull();
		await page.unmount();
	});

	test('an InvalidStateError is cured by unsubscribing and trying again', async () => {
		const env = installPushEnv({ invalidState: true });
		const page = await env.mount();
		let json: unknown;
		await act(async () => {
			json = await page.state.subscribe(KEY);
		});
		expect(env.calls.subscribe).toHaveLength(2);
		expect(json).toEqual({ endpoint: 'https://push.test/new' });
		await page.unmount();
	});
});

describe('no registered service worker', () => {
	test('rejects before the permission prompt', async () => {
		const env = installPushEnv({ noRegistration: true });
		const page = await env.mount();
		let error: unknown;
		await act(async () => {
			await page.state.subscribe(KEY).catch((e) => {
				error = e;
			});
		});
		expect(String(error)).toContain('register the service worker first');
		expect(env.calls.requested).toBe(0);
		expect(page.state.status).toBe('available');
		await page.unmount();
	});
});

describe('a second subscribe while one runs', () => {
	test('returns the same promise and asks once', async () => {
		const env = installPushEnv();
		const page = await env.mount();
		let first: Promise<unknown> | undefined;
		let second: Promise<unknown> | undefined;
		await act(async () => {
			first = page.state.subscribe(KEY);
			second = page.state.subscribe(KEY);
			await first;
		});
		expect(second).toBe(first);
		expect(env.calls.requested).toBe(1);
		expect(env.calls.subscribe).toHaveLength(1);
		await page.unmount();
	});

	test('sets nothing after unmount and does not throw', async () => {
		const env = installPushEnv();
		const page = await env.mount();
		let pending: Promise<unknown> | undefined;
		await act(async () => {
			pending = page.state.subscribe(KEY);
		});
		await page.unmount();
		await pending;
	});
});

describe('the mount-time read', () => {
	test('does not overwrite a subscribe that finished first', async () => {
		const env = installPushEnv({ holdFirstRead: true });
		const page = await env.mount();
		await act(async () => {
			await page.state.subscribe(KEY);
		});
		expect(page.state.status).toBe('granted');
		await act(async () => {
			env.release();
			await Promise.resolve();
		});
		expect(page.state.status).toBe('granted');
		expect(page.state.subscription).toEqual({
			endpoint: 'https://push.test/new',
		});
		await page.unmount();
	});
});

describe('one shared state', () => {
	test('a hook and usePushStatus agree after a subscribe', async () => {
		const env = installPushEnv();
		const seen: { status?: string; other?: string } = {};
		function A() {
			seen.status = usePushSubscription().status;
			return null;
		}
		function B() {
			seen.other = usePushStatus();
			return null;
		}
		const holder = {
			subscribe: undefined as undefined | (() => Promise<unknown>),
		};
		function C() {
			const push = usePushSubscription();
			holder.subscribe = () => push.subscribe(KEY);
			return null;
		}
		const root = createRoot(env.document.createElement('div'));
		await act(async () => {
			root.render(
				createElement(
					'div',
					null,
					createElement(A),
					createElement(B),
					createElement(C),
				),
			);
		});
		await act(async () => {
			await holder.subscribe?.();
		});
		expect(seen).toEqual({ status: 'granted', other: 'granted' });
		await act(async () => root.unmount());
	});
});

describe('re-reading the permission', () => {
	test('when the permission query changes', async () => {
		const env = installPushEnv({ permissions: true });
		const page = await env.mount();
		expect(page.state.permission).toBe('default');
		env.setPermission('denied');
		await act(async () => {
			env.status.onchange?.();
			await new Promise((resolve) => setTimeout(resolve, 5));
		});
		expect(page.state.status).toBe('denied');
		await page.unmount();
		expect(env.status.onchange).toBeNull();
	});

	test('when the tab shows again, without the permissions API', async () => {
		const env = installPushEnv();
		const page = await env.mount();
		env.setPermission('denied');
		await act(async () => {
			env.document.dispatchEvent(
				new (env.win['Event'] as typeof Event)('visibilitychange'),
			);
			await new Promise((resolve) => setTimeout(resolve, 5));
		});
		expect(page.state.status).toBe('denied');
		await page.unmount();
	});
});
