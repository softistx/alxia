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
import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
	useVisibleInterval,
	type VisibleIntervalOptions,
} from './use-visible-interval';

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

function setVisibility(state: 'visible' | 'hidden') {
	Object.defineProperty(document, 'visibilityState', {
		value: state,
		configurable: true,
	});
}

const advance = (ms: number) =>
	act(async () => {
		jest.advanceTimersByTime(ms);
	});

const change = () =>
	act(async () => {
		document.dispatchEvent(
			new win.Event('visibilitychange') as unknown as Event,
		);
	});

let root: Root | undefined;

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

/** Mounts a component that uses the hook, and returns `rerender`. */
async function mount(
	callback: () => void,
	options?: VisibleIntervalOptions,
	ms = EVERY,
) {
	function Screen(props: {
		cb: () => void;
		options: VisibleIntervalOptions | undefined;
	}) {
		useVisibleInterval(props.cb, ms, props.options);
		return null;
	}
	root = createRoot(document.createElement('div'));
	const rerender = (cb: () => void, next = options) =>
		act(async () => root?.render(createElement(Screen, { cb, options: next })));
	await rerender(callback);
	return rerender;
}

describe('useVisibleInterval', () => {
	test('runs the callback every interval while the page is visible', async () => {
		let runs = 0;
		await mount(() => {
			runs += 1;
		});
		await advance(EVERY - 1);
		expect(runs).toBe(0);
		await advance(1);
		expect(runs).toBe(1);
		await advance(EVERY);
		expect(runs).toBe(2);
	});

	test('runs nothing while the page is hidden', async () => {
		setVisibility('hidden');
		let runs = 0;
		await mount(() => {
			runs += 1;
		});
		await advance(EVERY * 3);
		expect(runs).toBe(0);
	});

	test('a page that turns hidden after the mount stops running', async () => {
		let runs = 0;
		await mount(() => {
			runs += 1;
		});
		await advance(EVERY);
		setVisibility('hidden');
		await advance(EVERY * 3);
		expect(runs).toBe(1);
	});

	test('runs at once when a hidden page comes back after more than an interval', async () => {
		setVisibility('hidden');
		let runs = 0;
		await mount(() => {
			runs += 1;
		});
		await advance(EVERY * 2 + 10);
		setVisibility('visible');
		await change();
		expect(runs).toBe(1);
		await advance(EVERY);
		expect(runs).toBe(2);
	});

	test('a page that comes back sooner than an interval waits for the tick', async () => {
		let runs = 0;
		await mount(() => {
			runs += 1;
		});
		await advance(EVERY / 2);
		await change();
		expect(runs).toBe(0);
	});

	test('does not run on becoming visible when runOnVisible is false', async () => {
		setVisibility('hidden');
		let runs = 0;
		await mount(
			() => {
				runs += 1;
			},
			{ runOnVisible: false },
		);
		await advance(EVERY * 2 + 10);
		setVisibility('visible');
		await change();
		expect(runs).toBe(0);
		await advance(EVERY);
		expect(runs).toBe(1);
	});

	test('runs nothing while disabled, and starts when enabled', async () => {
		let runs = 0;
		const cb = () => {
			runs += 1;
		};
		const rerender = await mount(cb, { enabled: false });
		await advance(EVERY * 3);
		expect(runs).toBe(0);
		await rerender(cb, { enabled: true });
		await advance(EVERY);
		expect(runs).toBe(1);
		await rerender(cb, { enabled: false });
		await advance(EVERY * 3);
		expect(runs).toBe(1);
	});

	test('runs the latest callback without restarting the timer', async () => {
		const seen: string[] = [];
		const rerender = await mount(() => seen.push('old'));
		await advance(EVERY / 2);
		await rerender(() => seen.push('new'));
		await advance(EVERY / 2);
		expect(seen).toEqual(['new']);
	});

	test('stops its timer and listener when the screen unmounts', async () => {
		let runs = 0;
		await mount(() => {
			runs += 1;
		});
		await act(async () => root?.unmount());
		root = undefined;
		await advance(EVERY * 3);
		await change();
		expect(runs).toBe(0);
	});

	test('keeps one timer under StrictMode', async () => {
		let runs = 0;
		function Screen() {
			useVisibleInterval(() => {
				runs += 1;
			}, EVERY);
			return null;
		}
		root = createRoot(document.createElement('div'));
		await act(async () =>
			root?.render(createElement(StrictMode, null, createElement(Screen))),
		);
		await advance(EVERY);
		expect(runs).toBe(1);
	});

	test('renders on the server without starting a timer', () => {
		let runs = 0;
		function Screen() {
			useVisibleInterval(() => {
				runs += 1;
			}, EVERY);
			return null;
		}
		renderToString(createElement(Screen));
		jest.advanceTimersByTime(EVERY * 2);
		expect(runs).toBe(0);
	});
});
