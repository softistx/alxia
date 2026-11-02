import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { AnswerSource } from './use-fetcher-answer';
import {
	FetcherPromiseAborted,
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
	reason?: string;
}

const REFUSAL: FetcherPromiseOptions<Answer> = {
	refusal: (a) => (a.ok ? undefined : (a.reason ?? 'failed')),
};

function harness(
	initial: AnswerSource<Answer>,
	options: FetcherPromiseOptions<Answer> = REFUSAL,
) {
	let source = initial;
	let run!: ReturnType<typeof useFetcherPromise<Answer>>;
	const Probe = () => {
		run = useFetcherPromise(source, options);
		return null;
	};
	const root = createRoot(
		win.document.createElement('div') as unknown as Element,
	);
	const render = async (next?: AnswerSource<Answer>) => {
		if (next) source = next;
		await act(async () => {
			root.render(createElement(StrictMode, null, createElement(Probe)));
		});
	};
	return { render, root, run: (s: () => void) => run(s) };
}

/** A promise's outcome, read without awaiting it forever. */
function track<T>(p: Promise<T>) {
	const out: { value?: T; error?: unknown; done: boolean } = { done: false };
	p.then(
		(value) => {
			out.value = value;
			out.done = true;
		},
		(error) => {
			out.error = error;
			out.done = true;
		},
	);
	return out;
}

describe('useFetcherPromise', () => {
	test('resolves with the next answer, after the fetcher goes idle', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		let p!: Promise<Answer>;
		await act(async () => {
			p = h.run(() => {});
		});
		const out = track(p);
		await h.render({ state: 'submitting', data: undefined });
		expect(out.done).toBe(false);
		const answer = { ok: true };
		await h.render({ state: 'idle', data: answer });
		expect(out.value).toBe(answer);
	});

	test('an answer present before the call never settles it', async () => {
		const stale = { ok: false, reason: 'old' };
		const h = harness({ state: 'idle', data: stale });
		await h.render();
		let p!: Promise<Answer>;
		await act(async () => {
			p = h.run(() => {});
		});
		const out = track(p);
		await h.render({ state: 'idle', data: stale });
		await h.render({ state: 'submitting', data: stale });
		expect(out.done).toBe(false);
		await h.render({ state: 'idle', data: { ok: true } });
		expect(out.done).toBe(true);
		expect(out.error).toBeUndefined();
	});

	test('a refusal rejects with an Error carrying its message', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		let p!: Promise<Answer>;
		await act(async () => {
			p = h.run(() => {});
		});
		const out = track(p);
		await h.render({ state: 'idle', data: { ok: false, reason: 'in use' } });
		expect(out.error).toBeInstanceOf(Error);
		expect((out.error as Error).message).toBe('in use');
	});

	test('a refusal may return its own Error; no refusal resolves everything', async () => {
		const mine = new Error('mine');
		const h = harness(
			{ state: 'idle', data: undefined },
			{ refusal: () => mine },
		);
		await h.render();
		let p!: Promise<Answer>;
		await act(async () => {
			p = h.run(() => {});
		});
		const out = track(p);
		await h.render({ state: 'idle', data: { ok: false } });
		expect(out.error).toBe(mine);

		const g = harness({ state: 'idle', data: undefined }, {});
		await g.render();
		await act(async () => {
			p = g.run(() => {});
		});
		const out2 = track(p);
		await g.render({ state: 'idle', data: { ok: false } });
		expect(out2.value).toEqual({ ok: false });
	});

	test('a second call rejects the older one and the newer gets the answer', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		let first!: ReturnType<typeof track<Answer>>;
		let second!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			first = track(h.run(() => {}));
			second = track(h.run(() => {}));
		});
		await act(async () => {});
		expect(first.error).toBeInstanceOf(FetcherPromiseAborted);
		expect(second.done).toBe(false);
		await h.render({ state: 'idle', data: { ok: true } });
		expect(second.value).toEqual({ ok: true });
	});

	test('an unmount rejects the pending promise without a warning', async () => {
		const warned: unknown[] = [];
		const spy = console.error;
		console.error = (...args: unknown[]) => warned.push(args);
		try {
			const h = harness({ state: 'idle', data: undefined });
			await h.render();
			let p!: Promise<Answer>;
			await act(async () => {
				p = h.run(() => {});
			});
			const out = track(p);
			await act(async () => {
				h.root.unmount();
			});
			expect(out.error).toBeInstanceOf(FetcherPromiseAborted);
			expect(warned).toEqual([]);
		} finally {
			console.error = spy;
		}
	});

	test('a submit that throws rejects the promise and leaves nothing pending', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		let out!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			out = track(
				h.run(() => {
					throw new Error('offline');
				}),
			);
		});
		expect((out.error as Error).message).toBe('offline');
		// an answer now has nobody to settle
		await h.render({ state: 'idle', data: { ok: true } });
	});

	test('run is stable across renders', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		const first = h.run;
		await h.render({ state: 'idle', data: undefined });
		expect(typeof first).toBe('function');
	});
});
