import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { AnswerSource } from './use-fetcher-answer';
import { useFetcherDone } from './use-fetcher-done';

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

function harness(initial: AnswerSource<Answer>) {
	let source = initial;
	let calls = 0;
	const Probe = () => {
		// a fresh predicate and callback on every render
		useFetcherDone(
			source,
			(a) => a.ok,
			() => {
				calls += 1;
			},
		);
		return null;
	};
	const mount = () => {
		const root = createRoot(
			win.document.createElement('div') as unknown as Element,
		);
		const render = async (next?: AnswerSource<Answer>) => {
			if (next) source = next;
			await act(async () => {
				root.render(createElement(StrictMode, null, createElement(Probe)));
			});
		};
		return { root, render };
	};
	return { mount, calls: () => calls };
}

describe('useFetcherDone', () => {
	test('calls onDone once when an accepted answer arrives idle', async () => {
		const h = harness({ state: 'idle', data: undefined });
		const { render } = h.mount();
		await render();
		await render({ state: 'submitting', data: undefined });
		expect(h.calls()).toBe(0);
		const done = { ok: true };
		await render({ state: 'idle', data: done });
		expect(h.calls()).toBe(1);
		await render({ state: 'idle', data: done });
		expect(h.calls()).toBe(1);
	});

	test('does not fire for the data present at mount (a dialog that reopens)', async () => {
		const h = harness({ state: 'idle', data: { ok: true } });
		const { render, root } = h.mount();
		await render();
		expect(h.calls()).toBe(0);
		await act(async () => root.unmount());
		const again = h.mount();
		await again.render();
		expect(h.calls()).toBe(0);
	});

	test('waits for idle: an answer while loading is not handled yet', async () => {
		const h = harness({ state: 'idle', data: undefined });
		const { render } = h.mount();
		await render();
		const done = { ok: true };
		await render({ state: 'loading', data: done });
		expect(h.calls()).toBe(0);
		await render({ state: 'idle', data: done });
		expect(h.calls()).toBe(1);
	});

	test('ignores an answer isDone refuses, then fires for the next accepted one', async () => {
		const h = harness({ state: 'idle', data: undefined });
		const { render } = h.mount();
		await render();
		await render({ state: 'idle', data: { ok: false } });
		expect(h.calls()).toBe(0);
		await render({ state: 'idle', data: { ok: true } });
		expect(h.calls()).toBe(1);
	});

	test('a second accepted answer (another object) fires again', async () => {
		const h = harness({ state: 'idle', data: undefined });
		const { render } = h.mount();
		await render();
		await render({ state: 'idle', data: { ok: true } });
		await render({ state: 'idle', data: { ok: true } });
		expect(h.calls()).toBe(2);
	});
});
