import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	test,
} from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
	createMemoryRouter,
	createRoutesStub,
	RouterProvider,
} from 'react-router';
import {
	resetNavigationFocus,
	useFocusOnNavigate,
} from './use-focus-on-navigate';
import {
	type RouteTransition,
	useRouteTransition,
} from './use-route-transition';

const globals = globalThis as Record<string, unknown>;
const KEYS = ['window', 'document', 'navigator', 'HTMLElement', 'Node'];
const saved = new Map<string, unknown>();
const cleanups: Array<() => void> = [];

afterEach(() => {
	resetNavigationFocus();
	while (cleanups.length) cleanups.pop()?.();
});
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

const sleep = (ms: number) =>
	act(async () => {
		await new Promise((resolve) => setTimeout(resolve, ms));
	});

async function mount(Layout: () => unknown, path = '/a') {
	const router = createMemoryRouter(
		[
			{
				path: '/',
				element: createElement(Layout as never),
				HydrateFallback: () => null,
				children: [
					{ path: 'a', element: null },
					{ path: 'b', element: null },
				],
			},
		],
		{ initialEntries: [path] },
	);
	const container = win.document.createElement('div');
	win.document.body.appendChild(container);
	const root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(createElement(RouterProvider, { router }));
	});
	await sleep(5);
	cleanups.push(() => {
		act(() => root.unmount());
		container.remove();
	});
	return { router };
}

function heading() {
	const h = () => createElement('h1', { ref: useFocusOnNavigate() }, 'Title');
	return h;
}

describe('useFocusOnNavigate', () => {
	test('no focus on the first render, focus after a push to another path', async () => {
		function Layout() {
			return createElement(heading());
		}
		const { router } = await mount(Layout);
		const h1 = win.document.querySelector('h1') as unknown as HTMLElement;
		expect(win.document.activeElement === (h1 as unknown)).toBe(false);
		await act(async () => {
			await router.navigate('/b');
		});
		await sleep(5);
		expect(win.document.activeElement === (h1 as unknown)).toBe(true);
		expect(h1.getAttribute('tabindex')).toBe('-1');
	});

	test('a pop focuses too; a replace and a search change do not', async () => {
		function Layout() {
			return createElement(heading());
		}
		const { router } = await mount(Layout);
		const h1 = win.document.querySelector('h1') as unknown as HTMLElement;
		await act(async () => {
			await router.navigate('/b', { replace: true });
		});
		await sleep(5);
		expect(win.document.activeElement === (h1 as unknown)).toBe(false);
		await act(async () => {
			await router.navigate('/b?q=1');
		});
		await sleep(5);
		expect(win.document.activeElement === (h1 as unknown)).toBe(false);
		await act(async () => {
			await router.navigate('/a');
		});
		await sleep(5);
		expect(win.document.activeElement === (h1 as unknown)).toBe(true);
		(h1 as unknown as { blur(): void }).blur();
		await act(async () => {
			await router.navigate(-1);
		});
		await sleep(5);
		expect(win.document.activeElement === (h1 as unknown)).toBe(true);
	});
});

describe('useFocusOnNavigate in each route', () => {
	test('a heading mounted by the new route takes focus; the first one does not', async () => {
		function Heading() {
			return createElement('h1', { ref: useFocusOnNavigate() }, 'T');
		}
		const router = createMemoryRouter(
			[
				{
					path: '/a',
					element: createElement(Heading),
					HydrateFallback: () => null,
				},
				{ path: '/b', element: createElement(Heading) },
			],
			{ initialEntries: ['/a'] },
		);
		const container = win.document.createElement('div');
		win.document.body.appendChild(container);
		const root = createRoot(container as unknown as Element);
		await act(async () => {
			root.render(createElement(RouterProvider, { router }));
		});
		await sleep(5);
		const first = win.document.querySelector('h1');
		expect(win.document.activeElement === (first as unknown)).toBe(false);
		await act(async () => {
			await router.navigate('/b');
		});
		await sleep(5);
		const second = win.document.querySelector('h1');
		expect(win.document.activeElement === (second as unknown)).toBe(true);
		act(() => root.unmount());
		container.remove();
	});

	test('it renders on the server', () => {
		const Stub = createRoutesStub([
			{
				path: '/',
				Component: () =>
					createElement('h1', { ref: useFocusOnNavigate() }, 'Title'),
			},
		]);
		expect(renderToString(createElement(Stub))).toContain('Title');
	});
});

describe('useRouteTransition', () => {
	test('true after a pathname change for the duration, never for a search change', async () => {
		const seen: RouteTransition[] = [];
		function Layout() {
			seen.push(useRouteTransition(30));
			return null;
		}
		const { router } = await mount(Layout);
		expect(seen.every((s) => !s.transitioning)).toBe(true);
		await act(async () => {
			await router.navigate('/a?q=1');
		});
		expect(seen.at(-1)?.transitioning).toBe(false);
		await act(async () => {
			await router.navigate('/b');
		});
		expect(seen.at(-1)).toEqual({ pathname: '/b', transitioning: true });
		await sleep(60);
		expect(seen.at(-1)).toEqual({ pathname: '/b', transitioning: false });
	});

	test('it renders on the server without transitioning', () => {
		const Stub = createRoutesStub([
			{
				path: '/',
				Component: () => {
					const t = useRouteTransition();
					return createElement('p', null, String(t.transitioning));
				},
			},
		]);
		expect(renderToString(createElement(Stub))).toContain('false');
	});
});
