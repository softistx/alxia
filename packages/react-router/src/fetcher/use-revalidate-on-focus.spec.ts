import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	jest,
	test,
} from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { useRevalidateOnFocus } from './use-revalidate-on-focus';

const globals = globalThis as Record<string, unknown>;
const KEYS = ['window', 'document', 'navigator', 'HTMLElement', 'Node'];
const saved = new Map<string, unknown>();
let win: Window;

beforeAll(() => {
	win = new Window({ url: 'https://app.test/' });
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

const MIN = 30_000;
let root: Root | undefined;

function setVisibility(state: 'visible' | 'hidden') {
	Object.defineProperty(document, 'visibilityState', {
		value: state,
		configurable: true,
	});
}

const flush = () => act(async () => {});
const fire = async (target: 'document' | 'window', type: string) => {
	await act(async () => {
		(target === 'document' ? document : window).dispatchEvent(
			new win.Event(type) as unknown as Event,
		);
	});
	await flush();
};
const hide = async () => {
	setVisibility('hidden');
	await fire('document', 'visibilitychange');
};
const show = async () => {
	setVisibility('visible');
	await fire('document', 'visibilitychange');
};
const later = (ms: number) => {
	jest.setSystemTime(Date.now() + ms);
};

beforeEach(() => {
	jest.useFakeTimers();
	setVisibility('visible');
});

afterEach(async () => {
	await act(async () => root?.unmount());
	root = undefined;
	jest.useRealTimers();
	setVisibility('visible');
});

async function mount(options?: { minHiddenMs?: number; enabled?: boolean }) {
	const runs = { count: 0, slow: false };
	function Screen() {
		useRevalidateOnFocus(options);
		return null;
	}
	const router = createMemoryRouter(
		[
			{
				path: '/',
				loader: async () => {
					runs.count += 1;
					if (runs.slow && runs.count > 1) await new Promise(() => {});
					return null;
				},
				Component: Screen,
				HydrateFallback: () => null,
			},
		],
		{ initialEntries: ['/'] },
	);
	root = createRoot(document.createElement('div'));
	await act(async () =>
		root?.render(createElement(RouterProvider, { router })),
	);
	await flush();
	await flush();
	return runs;
}

describe('useRevalidateOnFocus', () => {
	test('revalidates once when the page comes back after minHiddenMs', async () => {
		const runs = await mount();
		const first = runs.count;
		await hide();
		later(MIN);
		await show();
		expect(runs.count).toBe(first + 1);
	});

	test('does nothing when the page comes back sooner', async () => {
		const runs = await mount();
		const first = runs.count;
		await hide();
		later(MIN - 1);
		await show();
		expect(runs.count).toBe(first);
	});

	test('honours a custom minHiddenMs', async () => {
		const runs = await mount({ minHiddenMs: 5_000 });
		const first = runs.count;
		await hide();
		later(5_000);
		await show();
		expect(runs.count).toBe(first + 1);
	});

	test('revalidates when the window regains focus after a blur', async () => {
		const runs = await mount();
		const first = runs.count;
		await fire('window', 'blur');
		later(MIN);
		await fire('window', 'focus');
		expect(runs.count).toBe(first + 1);
	});

	test('a visibilitychange and a focus for one return revalidate once', async () => {
		const runs = await mount();
		const first = runs.count;
		await hide();
		await fire('window', 'blur');
		later(MIN);
		await show();
		await fire('window', 'focus');
		expect(runs.count).toBe(first + 1);
	});

	test('a focus with no earlier hiding does nothing', async () => {
		const runs = await mount();
		const first = runs.count;
		later(MIN * 2);
		await fire('window', 'focus');
		expect(runs.count).toBe(first);
	});

	test('skips while a revalidation is in flight', async () => {
		const runs = await mount();
		const first = runs.count;
		runs.slow = true;
		await hide();
		later(MIN);
		await show();
		const started = runs.count;
		expect(started).toBe(first + 1);
		await hide();
		later(MIN);
		await show();
		expect(runs.count).toBe(started);
	});

	test('does nothing while disabled', async () => {
		const runs = await mount({ enabled: false });
		const first = runs.count;
		await hide();
		later(MIN);
		await show();
		expect(runs.count).toBe(first);
	});

	test('removes its listeners on unmount', async () => {
		const runs = await mount();
		const first = runs.count;
		await act(async () => root?.unmount());
		root = undefined;
		await hide();
		later(MIN);
		await show();
		await fire('window', 'blur');
		later(MIN);
		await fire('window', 'focus');
		expect(runs.count).toBe(first);
	});

	test('renders on the server without touching the document', async () => {
		const { renderToString } = await import('react-dom/server');
		function Screen() {
			useRevalidateOnFocus();
			return createElement('p', null, 'ok');
		}
		const router = createMemoryRouter([{ path: '/', Component: Screen }]);
		expect(renderToString(createElement(RouterProvider, { router }))).toContain(
			'ok',
		);
	});
});
