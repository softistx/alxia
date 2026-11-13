import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import {
	createMemoryRouter,
	RouterProvider,
	useSearchParams,
} from 'react-router';
import type { ConsentAnswer } from '../answer';
import { type UseConsentOptions, useConsent } from './use-consent';

const globals = globalThis as Record<string, unknown>;
const KEYS = ['window', 'document', 'navigator', 'HTMLElement', 'Node'];
const saved = new Map<string, unknown>();
let win: Window;

beforeAll(() => {
	win = new Window({ url: 'https://app.test/oauth/consent?request_id=r1' });
	for (const key of KEYS) {
		saved.set(key, globals[key]);
		Object.defineProperty(globals, key, {
			value: (win as unknown as Record<string, unknown>)[key],
			configurable: true,
			writable: true,
		});
	}
	globals['IS_REACT_ACT_ENVIRONMENT'] = true;
});

afterAll(() => {
	for (const key of KEYS) {
		Object.defineProperty(globals, key, {
			value: saved.get(key),
			configurable: true,
			writable: true,
		});
	}
	globals['IS_REACT_ACT_ENVIRONMENT'] = undefined;
});

type Hook = ReturnType<typeof useConsent>;

const channel = { post() {}, answer: undefined, busy: false };
const channels = {
	request: channel,
	confirm: channel,
} as unknown as Pick<UseConsentOptions, 'request' | 'confirm'>;

/** A consent page whose action answers from `answers`, in order. */
async function mount(answers: ConsentAnswer[]) {
	const posted: unknown[] = [];
	const went: string[] = [];
	const probe: { hook?: Hook } = {};
	function Page() {
		probe.hook = useConsent('r1', { ...channels, go: (url) => went.push(url) });
		return null;
	}
	const router = createMemoryRouter(
		[
			{
				path: '/oauth/consent',
				element: createElement(Page),
				action: async ({ request }) => {
					posted.push(await request.json());
					return answers.shift();
				},
			},
		],
		{ initialEntries: ['/oauth/consent?request_id=r1'] },
	);
	const container = win.document.createElement('div');
	win.document.body.appendChild(container);
	const root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(createElement(RouterProvider, { router }));
	});
	const settle = () => act(async () => new Promise((r) => setTimeout(r, 20)));
	return { probe, posted, went, settle };
}

const approved: ConsentAnswer = {
	ok: true,
	intent: 'approve',
	id: 'r1',
	redirectTo: 'https://client.test/cb?code=1',
};

describe('useConsent', () => {
	test('a decision is posted as JSON, then the browser goes to the callback and stays pending', async () => {
		const { probe, posted, went, settle } = await mount([approved]);
		expect(probe.hook?.pending).toBe(false);
		await act(async () => probe.hook?.approve());
		await settle();
		expect(posted).toEqual([{ intent: 'approve', id: 'r1' }]);
		expect(went).toEqual(['https://client.test/cb?code=1']);
		expect(probe.hook?.pending).toBe('approve');
		// held until the page is left: a second click posts nothing
		await act(async () => probe.hook?.deny());
		await settle();
		expect(posted).toHaveLength(1);
	});

	test('approve(bound) posts the picker’s choice; a click event given as bound binds nothing', async () => {
		const chosen = await mount([approved]);
		await act(async () =>
			chosen.probe.hook?.approve({ type: 'tenant', id: 't1' }),
		);
		await chosen.settle();
		expect(chosen.posted).toEqual([
			{ intent: 'approve', id: 'r1', bound: { type: 'tenant', id: 't1' } },
		]);
		const clicked = await mount([approved]);
		const click = { type: 'click', target: {} } as unknown as {
			type: string;
			id: string;
		};
		await act(async () => clicked.probe.hook?.approve(click));
		await clicked.settle();
		expect(clicked.posted).toEqual([{ intent: 'approve', id: 'r1' }]);
	});

	test('an expired request is expired, and frees the card', async () => {
		const { probe, went, settle } = await mount([
			{
				ok: false,
				intent: 'deny',
				id: 'r1',
				stepUp: false,
				expired: true,
				error: '',
			},
		]);
		await act(async () => probe.hook?.deny());
		await settle();
		expect(probe.hook?.expired).toBe(true);
		expect(probe.hook?.pending).toBe(false);
		expect(went).toEqual([]);
	});

	test('another refusal is the error, cleared by the next decision', async () => {
		const { probe, settle } = await mount([
			{
				ok: false,
				intent: 'approve',
				id: 'r1',
				stepUp: false,
				expired: false,
				error: 'Nope',
			},
			approved,
		]);
		await act(async () => probe.hook?.approve());
		await settle();
		expect(probe.hook?.error).toBe('Nope');
		await act(async () => probe.hook?.approve());
		expect(probe.hook?.error).toBeUndefined();
		await settle();
	});

	test('a step-up refusal opens the dialog, and cancelling it frees the card', async () => {
		const { probe, went, settle } = await mount([
			{
				ok: false,
				intent: 'approve',
				id: 'r1',
				stepUp: true,
				expired: false,
				error: '',
			},
		]);
		await act(async () => probe.hook?.approve());
		await settle();
		expect(probe.hook?.dialogProps.open).toBe(true);
		expect(probe.hook?.pending).toBe('approve');
		expect(probe.hook?.error).toBeUndefined();
		await act(async () => probe.hook?.dialogProps.onCancel());
		expect(probe.hook?.dialogProps.open).toBe(false);
		expect(probe.hook?.pending).toBe(false);
		expect(went).toEqual([]);
	});

	test('another request id starts from a clean card', async () => {
		const answers: ConsentAnswer[] = [
			{
				ok: false,
				intent: 'deny',
				id: 'r1',
				stepUp: false,
				expired: true,
				error: '',
			},
		];
		const probe: { hook?: Hook } = {};
		function Page() {
			const id = useSearchParams()[0].get('request_id') ?? '';
			probe.hook = useConsent(id, { ...channels, go: () => {} });
			return null;
		}
		const router = createMemoryRouter(
			[
				{
					path: '/oauth/consent',
					element: createElement(Page),
					action: async () => answers.shift(),
				},
			],
			{ initialEntries: ['/oauth/consent?request_id=r1'] },
		);
		const container = win.document.createElement('div');
		win.document.body.appendChild(container);
		const root = createRoot(container as unknown as Element);
		await act(async () => {
			root.render(createElement(RouterProvider, { router }));
		});
		await act(async () => probe.hook?.deny());
		await act(async () => new Promise((r) => setTimeout(r, 20)));
		expect(probe.hook?.expired).toBe(true);
		await act(async () => {
			await router.navigate('/oauth/consent?request_id=r2');
		});
		expect(probe.hook?.expired).toBe(false);
	});
});
