import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { type LinkRefusal, refusalOf, useLinkPost } from './use-link-post';

const globals = globalThis as Record<string, unknown>;
const KEYS = ['window', 'document', 'navigator', 'HTMLElement', 'Node'];
const saved = new Map<string, unknown>();
let win: Window;

beforeAll(() => {
	win = new Window({ url: 'https://app.test/confirm' });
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

describe('refusalOf', () => {
	test('is undefined for no answer or an answer that refused nothing', () => {
		expect(refusalOf(undefined)).toBeUndefined();
		expect(refusalOf(null)).toBeUndefined();
		expect(refusalOf({})).toBeUndefined();
		expect(refusalOf({ formError: '', fieldErrors: {} })).toBeUndefined();
	});

	test('maps formError, retryAfter and fieldErrors.email', () => {
		expect(refusalOf({ formError: 'Expired' })).toEqual({ form: 'Expired' });
		expect(refusalOf({ retryAfter: 30 })).toEqual({ retryAfter: 30 });
		expect(refusalOf({ fieldErrors: { email: 'Bad' } })).toEqual({
			email: 'Bad',
		});
		expect(
			refusalOf({
				formError: 'Slow down',
				retryAfter: 0,
				fieldErrors: { email: 'Bad' },
			}),
		).toEqual({ form: 'Slow down', retryAfter: 0, email: 'Bad' });
	});

	test('leaves absent fields out', () => {
		expect(Object.keys(refusalOf({ formError: 'x' }) ?? {})).toEqual(['form']);
	});
});

async function settle(done: () => boolean) {
	for (let i = 0; i < 40 && !done(); i++) {
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 25));
		});
	}
}

describe('useLinkPost', () => {
	async function mount(action: (args: { request: Request }) => unknown) {
		const probe: { current?: ReturnType<typeof useLinkPost> } = {};
		function Page() {
			probe.current = useLinkPost();
			return null;
		}
		const router = createMemoryRouter(
			[{ path: '/confirm', element: createElement(Page), action }],
			{ initialEntries: ['/confirm'] },
		);
		const container = win.document.createElement('div');
		win.document.body.appendChild(container);
		const root = createRoot(container as unknown as Element);
		await act(async () => {
			root.render(createElement(RouterProvider, { router }));
		});
		return probe;
	}

	test('posts the body as JSON and resolves the refusal', async () => {
		const bodies: unknown[] = [];
		const probe = await mount(async ({ request }) => {
			bodies.push(await request.json());
			return { formError: 'Link expired', retryAfter: 5 };
		});
		expect(probe.current?.busy).toBe(false);
		let out: LinkRefusal | undefined;
		let done = false;
		await act(async () => {
			probe.current?.send({ link: 'abc' }).then((r) => {
				out = r;
				done = true;
			});
		});
		await settle(() => done);
		expect(bodies).toEqual([{ link: 'abc' }]);
		expect(done).toBe(true);
		expect(out).toEqual({ form: 'Link expired', retryAfter: 5 });
		expect(probe.current?.busy).toBe(false);
	});

	test('resolves undefined when nothing was refused', async () => {
		const probe = await mount(() => ({}));
		let out: LinkRefusal | undefined = { form: 'unset' };
		let done = false;
		await act(async () => {
			probe.current?.send({ link: 'abc' }).then((r) => {
				out = r;
				done = true;
			});
		});
		await settle(() => done);
		expect(done).toBe(true);
		expect(out).toBeUndefined();
	});
});
