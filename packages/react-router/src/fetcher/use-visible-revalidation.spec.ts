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
import { useVisibleRevalidation } from './use-visible-revalidation';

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

const EVERY = 1_000;
let root: Root | undefined;

function setVisibility(state: 'visible' | 'hidden') {
	Object.defineProperty(document, 'visibilityState', {
		value: state,
		configurable: true,
	});
}

const flush = () => act(async () => {});
const advance = async (ms: number) => {
	await act(async () => {
		jest.advanceTimersByTime(ms);
	});
	await flush();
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

/** A route whose loader counts its runs, under a screen that uses the hook. */
async function mount(enabled = true) {
	const runs = { count: 0 };
	function Screen() {
		useVisibleRevalidation(EVERY, { enabled });
		return null;
	}
	const router = createMemoryRouter(
		[
			{
				path: '/',
				loader: () => {
					runs.count += 1;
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

describe('useVisibleRevalidation', () => {
	test('reads the loaders again every interval while the page is visible', async () => {
		const runs = await mount();
		const first = runs.count;
		await advance(EVERY - 1);
		expect(runs.count).toBe(first);
		await advance(1);
		expect(runs.count).toBe(first + 1);
		await advance(EVERY);
		expect(runs.count).toBe(first + 2);
	});

	test('reads nothing while the page is hidden', async () => {
		setVisibility('hidden');
		const runs = await mount();
		const first = runs.count;
		await advance(EVERY * 3);
		expect(runs.count).toBe(first);
	});

	test('reads at once when a hidden page comes back after an interval', async () => {
		setVisibility('hidden');
		const runs = await mount();
		await advance(EVERY + 10);
		const before = runs.count;
		setVisibility('visible');
		await act(async () => {
			document.dispatchEvent(
				new win.Event('visibilitychange') as unknown as Event,
			);
		});
		await flush();
		expect(runs.count).toBe(before + 1);
	});

	test('reads nothing while disabled', async () => {
		const runs = await mount(false);
		const first = runs.count;
		await advance(EVERY * 2);
		expect(runs.count).toBe(first);
	});
});
