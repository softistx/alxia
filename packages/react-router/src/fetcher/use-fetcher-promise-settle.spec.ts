import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import {
	createMemoryRouter,
	RouterProvider,
	useFetcher,
	useLoaderData,
} from 'react-router';
import {
	type FetcherPromiseOptions,
	useFetcherPromise,
} from './use-fetcher-promise';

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

interface Answer {
	ok: boolean;
}

/** A list whose only row posts an action that removes it from the loader. */
async function removeTheRow(options: FetcherPromiseOptions<Answer>) {
	let done = false;
	let reload!: () => void;
	const reloaded = new Promise<void>((resolve) => {
		reload = resolve;
	});
	let finish!: () => Promise<Answer>;
	const Row = () => {
		const fetcher = useFetcher<Answer>();
		const run = useFetcherPromise<Answer>(fetcher, options);
		finish = () => run(() => fetcher.submit({ id: '1' }, { method: 'post' }));
		return createElement('li', null, 'row');
	};
	const List = () =>
		useLoaderData<boolean>() ? null : createElement(Row, null);
	let loads = 0;
	const router = createMemoryRouter([
		{
			path: '/',
			Component: List,
			HydrateFallback: () => null,
			loader: async () => {
				if (loads++ > 0) await reloaded;
				return done;
			},
			action: () => {
				done = true;
				return { ok: true };
			},
		},
	]);
	const container = win.document.createElement('div');
	const root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(createElement(RouterProvider, { router }));
	});

	const outcome: { value?: Answer; error?: unknown } = {};
	await act(async () => {
		finish().then(
			(value) => {
				outcome.value = value;
			},
			(error) => {
				outcome.error = error;
			},
		);
		await Bun.sleep(10);
	});
	const before = { ...outcome };
	await act(async () => {
		reload();
		await Bun.sleep(10);
	});
	const rows = container.textContent;
	await act(async () => {
		root.unmount();
	});
	router.dispose();
	return { before, outcome, rows };
}

describe('useFetcherPromise when the revalidation unmounts the caller', () => {
	test('by default the call rejects as unmounted', async () => {
		const { before, outcome, rows } = await removeTheRow({});
		expect(rows).toBe('');
		expect(before).toEqual({});
		expect(outcome.error).toMatchObject({ reason: 'unmounted' });
	});

	test("settleOn 'answer' resolves with the action's answer first", async () => {
		const { before, outcome, rows } = await removeTheRow({
			settleOn: 'answer',
		});
		expect(rows).toBe('');
		expect(before.value).toEqual({ ok: true });
		expect(outcome.error).toBeUndefined();
	});
});
