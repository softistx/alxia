import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { AnswerSource } from './use-fetcher-answer';
import {
	FetcherPromiseAborted,
	FetcherPromiseNoAnswer,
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
	const runs: Array<typeof run> = [];
	const refused: Answer[] = [];
	const Probe = () => {
		// a fresh options object and refusal closure on every render
		run = useFetcherPromise(
			source,
			options === REFUSAL
				? {
						refusal: (a) => {
							refused.push(a);
							return REFUSAL.refusal?.(a);
						},
					}
				: { ...options },
		);
		runs.push(run);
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
	return { render, root, runs, refused, run: (s: () => void) => run(s) };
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
		expect((first.error as FetcherPromiseAborted).reason).toBe('superseded');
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
			expect((out.error as FetcherPromiseAborted).reason).toBe('unmounted');
			expect(warned).toEqual([]);
		} finally {
			console.error = spy;
		}
	});

	test('a submit that throws or rejects rejects the promise and the next call still works', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		let bad!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			bad = track(
				h.run(() => {
					throw new Error('offline');
				}),
			);
		});
		expect((bad.error as Error).message).toBe('offline');
		// an answer with nothing pending reaches nobody
		await h.render({ state: 'idle', data: { ok: false, reason: 'stray' } });
		expect(h.refused).toEqual([]);
		let b!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			b = track(h.run(() => {}));
		});
		await h.render({ state: 'idle', data: { ok: true } });
		expect(b.value).toEqual({ ok: true });

		let rej!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			rej = track(h.run(() => Promise.reject(new Error('boom'))));
		});
		expect((rej.error as Error).message).toBe('boom');
		await h.render({ state: 'idle', data: { ok: false, reason: 'stray 2' } });
		expect(h.refused).toEqual([{ ok: true }]);
		let c!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			c = track(h.run(() => {}));
		});
		await h.render({ state: 'idle', data: { ok: true, reason: 'again' } });
		expect(c.value).toEqual({ ok: true, reason: 'again' });
	});

	test('a refusal that throws rejects with what it threw', async () => {
		const boom = new Error('bad refusal');
		const h = harness(
			{ state: 'idle', data: undefined },
			{
				refusal: () => {
					throw boom;
				},
			},
		);
		await h.render();
		let out!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			out = track(h.run(() => {}));
		});
		await h.render({ state: 'idle', data: { ok: true } });
		expect(out.error).toBe(boom);
	});

	test('a submit that ends idle with the same data rejects with FetcherPromiseNoAnswer', async () => {
		const same = { ok: true };
		const h = harness({ state: 'idle', data: same });
		await h.render();
		let p!: Promise<Answer>;
		await act(async () => {
			p = h.run(() => {});
		});
		const out = track(p);
		await h.render({ state: 'submitting', data: same });
		expect(out.done).toBe(false);
		await h.render({ state: 'idle', data: same });
		expect(out.error).toBeInstanceOf(FetcherPromiseNoAnswer);
		expect(out.error).toBeInstanceOf(Error);
	});

	test('a submit answered null or undefined rejects with FetcherPromiseNoAnswer, and the next call works', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		let p!: Promise<Answer>;
		await act(async () => {
			p = h.run(() => {});
		});
		const out = track(p);
		await h.render({ state: 'submitting', data: undefined });
		await h.render({ state: 'loading', data: undefined });
		expect(out.done).toBe(false);
		await h.render({
			state: 'idle',
			data: null as unknown as Answer | undefined,
		});
		expect(out.error).toBeInstanceOf(FetcherPromiseNoAnswer);
		expect(h.refused).toEqual([]);

		let next!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			next = track(h.run(() => {}));
		});
		await h.render({ state: 'submitting', data: undefined });
		await h.render({ state: 'idle', data: { ok: true } });
		expect(next.value).toEqual({ ok: true });
	});

	test('an idle fetcher with no submission in between never rejects the pending call', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		let p!: Promise<Answer>;
		await act(async () => {
			p = h.run(() => {});
		});
		const out = track(p);
		await h.render({ state: 'idle', data: undefined });
		expect(out.done).toBe(false);
	});

	test('run is the same function across renders and options', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		await h.render({ state: 'idle', data: undefined });
		await h.render({ state: 'submitting', data: undefined });
		expect(h.runs.length).toBeGreaterThan(2);
		const first = h.runs.at(0);
		for (const r of h.runs) expect(Object.is(r, first)).toBe(true);
	});

	test("settleOn 'answer' resolves while the fetcher is still revalidating", async () => {
		const h = harness(
			{ state: 'idle', data: undefined },
			{ settleOn: 'answer' },
		);
		await h.render();
		let p!: Promise<Answer>;
		await act(async () => {
			p = h.run(() => {});
		});
		const out = track(p);
		await h.render({ state: 'submitting', data: undefined });
		expect(out.done).toBe(false);
		const answer = { ok: true };
		await h.render({ state: 'loading', data: answer });
		expect(out.value).toBe(answer);
	});

	test("settleOn 'answer' never settles a later call with the earlier answer", async () => {
		const h = harness(
			{ state: 'idle', data: undefined },
			{ settleOn: 'answer' },
		);
		await h.render();
		let first!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			first = track(h.run(() => {}));
		});
		const one = { ok: true, reason: 'one' };
		await h.render({ state: 'loading', data: one });
		expect(first.value).toBe(one);
		let second!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			second = track(h.run(() => {}));
		});
		await h.render({ state: 'submitting', data: one });
		await h.render({ state: 'loading', data: one });
		expect(second.done).toBe(false);
		const two = { ok: true, reason: 'two' };
		await h.render({ state: 'loading', data: two });
		expect(second.value).toBe(two);
	});

	test('by default the answer is not handed over before the fetcher is idle', async () => {
		const h = harness({ state: 'idle', data: undefined });
		await h.render();
		let p!: Promise<Answer>;
		await act(async () => {
			p = h.run(() => {});
		});
		const out = track(p);
		await h.render({ state: 'loading', data: { ok: true } });
		expect(out.done).toBe(false);
	});

	test("settleOn 'answer' rejects a refusal while revalidating, once", async () => {
		const h = harness(
			{ state: 'idle', data: undefined },
			{ ...REFUSAL, settleOn: 'answer' },
		);
		await h.render();
		let out!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			out = track(h.run(() => {}));
		});
		await h.render({ state: 'submitting', data: undefined });
		const answer = { ok: false, reason: 'taken' };
		await h.render({ state: 'loading', data: answer });
		expect(out.error).toEqual(new Error('taken'));
		await h.render({ state: 'idle', data: answer });
		expect(out.error).toEqual(new Error('taken'));
	});

	test("settleOn 'answer' leaves a null answer to the no-answer rejection", async () => {
		const h = harness(
			{ state: 'idle', data: undefined },
			{ settleOn: 'answer' },
		);
		await h.render();
		let out!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			out = track(h.run(() => {}));
		});
		const none = null as unknown as Answer;
		await h.render({ state: 'submitting', data: undefined });
		await h.render({ state: 'loading', data: none });
		expect(out.done).toBe(false);
		await h.render({ state: 'idle', data: none });
		expect(out.error).toBeInstanceOf(FetcherPromiseNoAnswer);
	});

	test("settleOn 'answer' rejects an unmount before the answer", async () => {
		const h = harness(
			{ state: 'idle', data: undefined },
			{ settleOn: 'answer' },
		);
		await h.render();
		let out!: ReturnType<typeof track<Answer>>;
		await act(async () => {
			out = track(h.run(() => {}));
		});
		await h.render({ state: 'submitting', data: undefined });
		await act(async () => {
			h.root.unmount();
		});
		expect(out.error).toBeInstanceOf(FetcherPromiseAborted);
		expect(out.error).toMatchObject({ reason: 'unmounted' });
	});
});
