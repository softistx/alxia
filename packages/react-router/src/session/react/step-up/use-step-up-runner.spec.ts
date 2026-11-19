import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type {
	StepUpConfirmAnswer,
	StepUpRequestAnswer,
} from '../../model/step-up-answers';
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
	const confirms: unknown[] = [];
	const state = {
		answer: undefined as unknown,
		request: undefined as StepUpRequestAnswer | undefined,
		confirm: undefined as
			| { ok: true; intent: 'confirm-step-up' }
			| StepUpConfirmAnswer
			| undefined,
		via: 'email' as 'email' | 'secondFactor',
		/** Runs inside `post`: throw or return a rejected promise to fail it. */
		onPost: undefined as ((r: Req) => void | Promise<unknown>) | undefined,
	};
	let hook!: Hook;
	function Page() {
		hook = useStepUpRunner<Req, Out>({
			answer: state.answer,
			post: (r) => {
				posts.push(r);
				return state.onPost?.(r);
			},
			request: { post: () => {}, answer: state.request, busy: false },
			confirm: {
				post: (f) => void confirms.push(f),
				answer: state.confirm,
				busy: false,
			},
			spendsCode: (r) => r.id === 'code',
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
	const unmount = () =>
		act(async () => {
			root.unmount();
		});
	await rerender();
	/** Starts a run inside act; `done` is its promise (boxed, so awaiting this call does not wait for it). */
	const run = async (r: Req) => {
		let done!: Promise<Out | 'cancelled'>;
		await act(async () => {
			done = hook.run(r);
			// Marks a rejection handled: the spec asserts it on `done` later.
			done.catch(() => {});
		});
		return { done };
	};
	return {
		posts,
		confirms,
		unmount,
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

	/** Opens the dialog behind a run of `req` and walks it to the code phase. */
	async function behindStepUp(
		page: Awaited<ReturnType<typeof mount>>,
		req: Req,
	) {
		const { done } = await page.run(req);
		page.state.answer = refused;
		await page.rerender();
		page.state.request = {
			...granted,
			via: page.state.via,
		} as StepUpRequestAnswer;
		await page.rerender();
		return { done };
	}

	test('unmounting settles the pending run as cancelled', async () => {
		const page = await mount();
		const { done } = await page.run(a);
		await page.unmount();
		expect(await done).toBe('cancelled');
	});

	test('replacing a run behind an open dialog closes the dialog and confirm does not repost', async () => {
		const page = await mount();
		const { done: first } = await behindStepUp(page, a);
		expect(page.hook.dialogProps.open).toBe(true);
		const { done: second } = await page.run(b);
		expect(await first).toBe('cancelled');
		expect(page.hook.dialogProps.open).toBe(false);
		act(() => page.hook.dialogProps.onSubmit('123456'));
		page.state.confirm = { ok: true, intent: 'confirm-step-up' };
		await page.rerender();
		expect(page.posts).toEqual([a, b]);
		page.state.answer = { ok: true };
		await page.rerender();
		expect(await second).toEqual({ ok: true });
	});

	test('a stale answer left after a settled run does not settle the next run', async () => {
		const page = await mount();
		const { done: first } = await page.run(a);
		page.state.answer = { ok: true };
		await page.rerender();
		await first;
		let settled = false;
		const { done: second } = await page.run(b);
		void second.then(() => {
			settled = true;
		});
		await page.rerender();
		expect(settled).toBe(false);
		page.state.answer = { ok: false, error: 'second' };
		await page.rerender();
		expect(await second).toEqual({ ok: false, error: 'second' });
	});

	test('cancel, then run again with the same refused answer still held: no dialog, the new answer settles', async () => {
		const page = await mount();
		const { done: first } = await behindStepUp(page, a);
		await act(async () => page.hook.cancel());
		expect(await first).toBe('cancelled');
		const { done } = await page.run(b);
		await page.rerender();
		expect(page.hook.dialogProps.open).toBe(false);
		page.state.answer = { ok: true };
		await page.rerender();
		expect(await done).toEqual({ ok: true });
	});

	test('a run replaced before any answer stays cancelled; the answer settles only the second', async () => {
		const page = await mount();
		const { done: first } = await page.run(a);
		const { done: second } = await page.run(b);
		page.state.answer = { ok: true };
		await page.rerender();
		expect(await first).toBe('cancelled');
		expect(await second).toEqual({ ok: true });
	});

	test('a refusal arriving after cancel() opens no dialog and posts nothing more', async () => {
		const page = await mount();
		const { done } = await page.run(a);
		await act(async () => page.hook.cancel());
		expect(await done).toBe('cancelled');
		page.state.answer = refused;
		await page.rerender();
		expect(page.hook.dialogProps.open).toBe(false);
		expect(page.posts).toEqual([a]);
		expect(page.hook.busy).toBe(false);
	});

	test('a refusal left by a cancelled run does not open the dialog when the next run starts', async () => {
		const page = await mount();
		const { done: first } = await page.run(a);
		await act(async () => page.hook.cancel());
		await first;
		page.state.answer = refused;
		await page.rerender();
		const { done } = await page.run(b);
		await page.rerender();
		expect(page.hook.dialogProps.open).toBe(false);
		page.state.answer = { ok: true };
		await page.rerender();
		expect(await done).toEqual({ ok: true });
	});

	test('a post that throws rejects the run and clears busy', async () => {
		const page = await mount();
		page.state.onPost = () => {
			throw new Error('boom');
		};
		const { done } = await page.run(a);
		await expect(done).rejects.toThrow('boom');
		expect(page.hook.busy).toBe(false);
	});

	test('a post that rejects rejects the run and clears busy', async () => {
		const page = await mount();
		page.state.onPost = () => Promise.reject(new Error('offline'));
		const { done } = await page.run(a);
		await expect(done).rejects.toThrow('offline');
		await page.rerender();
		expect(page.hook.busy).toBe(false);
	});

	test('a replay post that rejects rejects the run', async () => {
		const page = await mount();
		const { done } = await behindStepUp(page, a);
		page.state.onPost = () => Promise.reject(new Error('offline'));
		page.state.confirm = { ok: true, intent: 'confirm-step-up' };
		await page.rerender();
		await expect(done).rejects.toThrow('offline');
		expect(page.hook.busy).toBe(false);
	});

	test('a post returning the outcome settles the run with it', async () => {
		const page = await mount();
		page.state.onPost = () => Promise.resolve({ ok: true });
		const { done } = await page.run(a);
		expect(await done).toEqual({ ok: true });
		await page.rerender();
		expect(page.hook.busy).toBe(false);
	});

	test('a post returning a step-up refusal opens the dialog and the replay value settles the run', async () => {
		const page = await mount();
		page.state.onPost = () => Promise.resolve(refused);
		const { done } = await page.run(a);
		await page.rerender();
		expect(page.hook.dialogProps.open).toBe(true);
		page.state.request = granted;
		await page.rerender();
		page.state.onPost = () => Promise.resolve({ ok: true });
		act(() => page.hook.dialogProps.onSubmit('123456'));
		page.state.confirm = { ok: true, intent: 'confirm-step-up' };
		await page.rerender();
		expect(await done).toEqual({ ok: true });
		await page.rerender();
		expect(page.hook.dialogProps.open).toBe(false);
		expect(page.posts).toEqual([a, a]);
	});

	test('a replaced run settles with its own outcome, never the next run answer', async () => {
		const page = await mount();
		const late: { resolve(v: unknown): void }[] = [];
		page.state.onPost = () =>
			new Promise((resolve) => {
				late.push({ resolve });
			});
		const { done: first } = await page.run(a);
		const { done: second } = await page.run(b);
		await act(async () => late[1]?.resolve({ ok: true, error: 'second' }));
		expect(await second).toEqual({ ok: true, error: 'second' });
		await act(async () => late[0]?.resolve({ ok: false, error: 'first' }));
		expect(await first).toEqual({ ok: false, error: 'first' });
	});

	test('a replaced run whose own post rejects rejects with that error', async () => {
		const page = await mount();
		const late: { reject(e: unknown): void }[] = [];
		page.state.onPost = () =>
			new Promise((_, reject) => {
				late.push({ reject });
			});
		const { done: first } = await page.run(a);
		await page.run(b);
		const caught = first.then(
			() => 'resolved',
			(e: Error) => e.message,
		);
		await act(async () => late[0]?.reject(new Error('first failed')));
		expect(await caught).toBe('first failed');
		expect(page.hook.busy).toBe(true);
	});

	test('a replaced run whose promise resolves undefined or a step-up refusal settles cancelled', async () => {
		const page = await mount();
		const late: { resolve(v: unknown): void }[] = [];
		page.state.onPost = () =>
			new Promise((resolve) => {
				late.push({ resolve });
			});
		const { done: first } = await page.run(a);
		const { done: second } = await page.run(b);
		const { done: third } = await page.run(a);
		await act(async () => late[0]?.resolve(undefined));
		expect(await first).toBe('cancelled');
		await act(async () => late[1]?.resolve(refused));
		expect(await second).toBe('cancelled');
		expect(page.hook.dialogProps.open).toBe(false);
		await act(async () => late[2]?.resolve({ ok: true }));
		expect(await third).toEqual({ ok: true });
	});

	test('a post returning a step-up refusal, then cancel(), cancels the run and a new run is not opened by it', async () => {
		const page = await mount();
		page.state.onPost = () => Promise.resolve(refused);
		const { done } = await page.run(a);
		await page.rerender();
		await act(async () => page.hook.cancel());
		expect(await done).toBe('cancelled');
		page.state.onPost = () => Promise.resolve({ ok: true });
		const { done: next } = await page.run(b);
		expect(await next).toEqual({ ok: true });
		expect(page.hook.dialogProps.open).toBe(false);
	});

	test('dismissNotice clears confirmedNotice without a new run', async () => {
		const page = await mount();
		page.state.via = 'secondFactor';
		await behindStepUp(page, { intent: 'disable', id: 'code' });
		act(() => page.hook.dialogProps.onSubmit('123456'));
		page.state.confirm = { ok: true, intent: 'confirm-step-up' };
		await page.rerender();
		expect(page.hook.confirmedNotice).toBe(true);
		await act(async () => page.hook.dismissNotice());
		expect(page.hook.confirmedNotice).toBe(false);
		expect(page.posts).toHaveLength(1);
	});

	test('a code spent by a second-factor step-up cancels the run and shows the notice', async () => {
		const page = await mount();
		page.state.via = 'secondFactor';
		const { done } = await behindStepUp(page, {
			intent: 'disable',
			id: 'code',
		});
		act(() => page.hook.dialogProps.onSubmit('123456'));
		page.state.confirm = { ok: true, intent: 'confirm-step-up' };
		await page.rerender();
		expect(await done).toBe('cancelled');
		expect(page.hook.confirmedNotice).toBe(true);
		expect(page.hook.busy).toBe(false);
		expect(page.posts).toHaveLength(1);
	});

	test('busy holds through the step-up and ends with the replayed answer', async () => {
		const page = await mount();
		const { done } = await behindStepUp(page, a);
		expect(page.hook.busy).toBe(true);
		act(() => page.hook.dialogProps.onSubmit('123456'));
		page.state.confirm = { ok: true, intent: 'confirm-step-up' };
		await page.rerender();
		expect(page.hook.busy).toBe(true);
		page.state.answer = { ok: true };
		await page.rerender();
		await done;
		expect(page.hook.busy).toBe(false);
	});

	test('a direct cancel() resolves cancelled and closes the dialog', async () => {
		const page = await mount();
		const { done } = await behindStepUp(page, a);
		await act(async () => page.hook.cancel());
		expect(await done).toBe('cancelled');
		expect(page.hook.dialogProps.open).toBe(false);
		expect(page.hook.busy).toBe(false);
	});

	test('a failed step-up keeps the run pending and the dialog open', async () => {
		const page = await mount();
		const { done } = await behindStepUp(page, a);
		let settled = false;
		void done.then(() => {
			settled = true;
		});
		act(() => page.hook.dialogProps.onSubmit('000000'));
		page.state.confirm = {
			ok: false,
			intent: 'confirm-step-up',
			error: 'invalid',
			locked: false,
		};
		await page.rerender();
		expect(page.hook.dialogProps.open).toBe(true);
		expect(settled).toBe(false);
		expect(page.posts).toEqual([a]);
		await act(async () => page.hook.dialogProps.onCancel());
		expect(await done).toBe('cancelled');
	});
});
