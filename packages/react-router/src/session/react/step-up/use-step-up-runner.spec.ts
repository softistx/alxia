import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { StepUpRequestAnswer } from '../../model/step-up-answers';
import { useStepUpRunner } from './use-step-up-runner';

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

type Req = { intent: string; id: string };
type Out = { ok: boolean; error?: string };
type Hook = ReturnType<typeof useStepUpRunner<Req, Out>>;

const refused = { ok: false, stepUp: true } as const;
const granted: StepUpRequestAnswer = {
	ok: true,
	intent: 'request-step-up',
	challenge: 'c1',
	via: 'email',
};

/** A page whose fetcher answers the spec sets by hand. */
async function mount() {
	const posts: Req[] = [];
	const state = {
		answer: undefined as unknown,
		request: undefined as StepUpRequestAnswer | undefined,
		confirm: undefined as { ok: true; intent: 'confirm-step-up' } | undefined,
	};
	let hook!: Hook;
	function Page() {
		hook = useStepUpRunner<Req, Out>({
			answer: state.answer,
			post: (r) => void posts.push(r),
			request: { post: () => {}, answer: state.request, busy: false },
			confirm: { post: () => {}, answer: state.confirm, busy: false },
		});
		return null;
	}
	const root = createRoot(
		win.document.body.appendChild(
			win.document.createElement('div'),
		) as unknown as Element,
	);
	const rerender = () =>
		act(async () => {
			root.render(createElement(Page));
		});
	await rerender();
	/** Starts a run inside act; `done` is its promise (boxed, so awaiting this call does not wait for it). */
	const run = async (r: Req) => {
		let done!: Promise<Out | 'cancelled'>;
		await act(async () => {
			done = hook.run(r);
		});
		return { done };
	};
	return {
		posts,
		state,
		rerender,
		run,
		get hook() {
			return hook;
		},
	};
}

const a: Req = { intent: 'remove', id: '1' };
const b: Req = { intent: 'remove', id: '2' };

describe('useStepUpRunner', () => {
	test('a plain success settles the run with the answer', async () => {
		const page = await mount();
		const { done: p } = await page.run(a);
		expect(page.posts).toEqual([a]);
		expect(page.hook.busy).toBe(true);
		page.state.answer = { ok: true };
		await page.rerender();
		expect(await p).toEqual({ ok: true });
		expect(page.hook.busy).toBe(false);
	});

	test('an error answer settles the run too, it is not a step-up', async () => {
		const page = await mount();
		const { done: p } = await page.run(a);
		page.state.answer = { ok: false, error: 'nope' };
		await page.rerender();
		expect(await p).toEqual({ ok: false, error: 'nope' });
		expect(page.hook.dialogProps.open).toBe(false);
	});

	test('a step-up refusal opens the dialog, keeps the run pending and replays the same request', async () => {
		const page = await mount();
		let settled = false;
		let result: Out | 'cancelled' | undefined;
		const { done } = await page.run(a);
		void done.then((o) => {
			settled = true;
			result = o;
		});
		page.state.answer = refused;
		await page.rerender();
		expect(page.hook.dialogProps.open).toBe(true);
		expect(settled).toBe(false);

		page.state.request = granted;
		await page.rerender();
		act(() => page.hook.dialogProps.onSubmit('123456'));
		page.state.confirm = { ok: true, intent: 'confirm-step-up' };
		await page.rerender();
		expect(page.posts).toEqual([a, a]);
		expect(settled).toBe(false);

		page.state.answer = { ok: true };
		await page.rerender();
		expect(settled).toBe(true);
		expect(result).toEqual({ ok: true });
		expect(page.hook.dialogProps.open).toBe(false);
	});

	test('cancelling the dialog resolves the run as cancelled', async () => {
		const page = await mount();
		const { done: p } = await page.run(a);
		page.state.answer = refused;
		await page.rerender();
		await act(async () => page.hook.dialogProps.onCancel());
		expect(await p).toBe('cancelled');
		expect(page.hook.dialogProps.open).toBe(false);
		expect(page.hook.busy).toBe(false);
	});

	test('a new run replaces the pending one, which resolves as cancelled', async () => {
		const page = await mount();
		const { done: first } = await page.run(a);
		const { done: second } = await page.run(b);
		expect(await first).toBe('cancelled');
		expect(page.posts).toEqual([a, b]);
		page.state.answer = { ok: true };
		await page.rerender();
		expect(await second).toEqual({ ok: true });
	});
});
