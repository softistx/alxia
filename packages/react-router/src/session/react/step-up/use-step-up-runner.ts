import { useCallback, useEffect, useRef, useState } from 'react';
import type { StepUpDialogProps } from './dialog-props';
import { asksStepUp } from './phase';
import {
	type StepUpReplayOptions,
	useStepUpReplay,
} from './use-step-up-replay';

export interface StepUpRunnerOptions<Request>
	extends Pick<
		StepUpReplayOptions<Request>,
		'request' | 'confirm' | 'spendsCode'
	> {
	/**
	 * The settled answer of the sensitive action: the fetcher's `data` once it
	 * is idle (`fetcher.state === 'idle' ? fetcher.data : undefined`). A new
	 * answer settles the pending run, unless it asks for a step-up.
	 */
	answer: unknown;
	/** Sends one request (a JSON submit of your fetcher). Also used for the replay. */
	post(request: Request): void | Promise<unknown>;
}

/**
 * Runs sensitive actions as promises. `run(request)` posts the request and
 * resolves with the answer that settles it, or with `'cancelled'` when the
 * step-up dialog is cancelled or another `run` replaces it. An answer asking
 * for a step-up opens the dialog and keeps the promise pending; once the
 * session is confirmed the same request is posted again and its answer
 * settles the run. One dialog serves every feature that shares the runner.
 *
 * `post` may return a promise of the outcome (`run(() => save(input))`, as
 * `post: (r) => save(r)`): when it resolves with a value, the run settles with
 * it, a refusal asking for a step-up included (it opens the dialog and the
 * replay's value settles the run). A promise resolving with `undefined` (a
 * fetcher's `submit`) leaves the settling to the `answer` channel. An error
 * thrown by `post`, synchronously or as a rejection (the replay included),
 * rejects `run()` and clears `busy`.
 *
 * A run replaced by another `run` settles with its own action's outcome once
 * its promise arrives (or rejects with its error); when its `post` returned no
 * promise it resolves `'cancelled'`. Its late value never settles the next run.
 *
 * `run` keeps one identity for the life of the component and reads the latest
 * `post`. Not tied to a UI library: `dialogProps` are plain.
 *
 * One runner is backed by one fetcher key (one fetcher): a new submit on a
 * fetcher supersedes the one in flight, so the answer of a replaced run never
 * arrives to settle the run that replaced it. A run pending when the component
 * unmounts resolves as `'cancelled'`. When the step-up spent the action's own
 * code (`spendsCode`), the run resolves as `'cancelled'` and `confirmedNotice`
 * is true: the page shows "confirmed, type a new code".
 *
 * @example
 * const fetcher = useFetcher<Outcome>({ key: 'item-actions' });
 * const { run, busy, dialogProps } = useStepUpRunner<ItemRequest, Outcome>({
 * 	answer: fetcher.state === 'idle' ? fetcher.data : undefined,
 * 	post: (r) => void fetcher.submit(r, { method: 'post', encType: 'application/json' }),
 * 	request, // the step-up channels, as for useStepUpReplay
 * 	confirm,
 * });
 * const outcome = await run({ intent: 'remove', id });
 * if (outcome !== 'cancelled' && outcome.ok) { ... }
 * return <StepUpDialog {...dialogProps} />;
 */
export function useStepUpRunner<Request, Outcome = unknown>({
	answer,
	post,
	request,
	confirm,
	spendsCode,
}: StepUpRunnerOptions<Request>): {
	/** Posts the request; resolves with its outcome, or `'cancelled'`. */
	run(request: Request): Promise<Outcome | 'cancelled'>;
	/** A run is pending (posted, or waiting behind the step-up). */
	busy: boolean;
	/** Props of your step-up dialog; its `onCancel` also cancels the pending run. */
	dialogProps: StepUpDialogProps;
	/** Cancels the pending run and closes the dialog. */
	cancel(): void;
	/** A second-factor step-up spent the request's code: the run is cancelled, ask for a new code. */
	confirmedNotice: boolean;
	/** Clears `confirmedNotice` without starting a run. */
	dismissNotice(): void;
} {
	const runs = useRef(pendingRuns<Request, Outcome>()).current;
	const poster = useRef(post);
	poster.current = post;
	const [busy, setBusy] = useState(false);
	// A step-up refusal that `post` returned itself (not through `answer`).
	const [direct, setDirect] = useState<unknown>(undefined);
	const mounted = useRef(true);
	const latest = useRef(answer);
	latest.current = answer;
	// The answer held when the pending run started: it is not that run's answer.
	const seen = useRef<unknown>(undefined);
	const cancelReplay = useRef<() => void>(() => {});
	const finishRef = useRef<(o: Outcome | 'cancelled') => void>(() => {});

	// Sends the pending run's request; its own promise, when `post` returns
	// one, settles it (or rejects it) while it is still the pending run.
	const send = useCallback(
		(req: Request) => {
			const id = runs.id();
			const fail = (error: unknown) => {
				if (runs.id() !== id) return;
				cancelReplay.current();
				runs.reject(error);
				if (mounted.current) setBusy(false);
			};
			try {
				const sent = poster.current(req);
				if (!isThenable(sent)) return;
				runs.sent(id, sent);
				sent.then((value) => {
					if (runs.id() !== id || value === undefined) return;
					// The replay hook sees it too: a refusal opens the step-up, any
					// other value closes the one waiting on the replay.
					setDirect(value);
					if (!asksStepUp(value)) finishRef.current(value as Outcome);
				}, fail);
			} catch (error) {
				fail(error);
			}
		},
		[runs],
	);

	const replay = useStepUpReplay<Request>({
		// Only the answers of the pending run can open the step-up dialog.
		answer:
			direct ??
			(runs.current() !== undefined && answer !== seen.current
				? answer
				: undefined),
		action: runs.last(),
		replay() {
			const current = runs.current();
			if (current !== undefined) {
				setDirect(undefined);
				send(current);
			}
		},
		request,
		confirm,
		...(spendsCode ? { spendsCode } : {}),
	});
	cancelReplay.current = replay.cancel;

	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			runs.settle('cancelled');
		};
	}, [runs]);

	const finish = useCallback(
		(outcome: Outcome | 'cancelled') => {
			if (runs.settle(outcome) && mounted.current) setBusy(false);
		},
		[runs],
	);
	finishRef.current = finish;

	useEffect(() => {
		if (answer === undefined || asksStepUp(answer)) return;
		finish(answer as Outcome);
	}, [answer, finish]);

	// The code was spent by the step-up: nothing is replayed.
	useEffect(() => {
		if (replay.confirmedNotice) finish('cancelled');
	}, [replay.confirmedNotice, finish]);

	const run = useCallback(
		(req: Request) =>
			new Promise<Outcome | 'cancelled'>((resolve, reject) => {
				// A replaced run is closed with its own outcome, and its step-up
				// is closed, never left hanging.
				runs.replace();
				cancelReplay.current();
				setDirect(undefined);
				seen.current = latest.current;
				runs.start(req, resolve, reject);
				setBusy(true);
				send(req);
			}),
		[runs, send],
	);

	const cancel = useCallback(() => {
		cancelReplay.current();
		finish('cancelled');
	}, [finish]);

	return {
		run,
		busy,
		dialogProps: { ...replay.dialogProps, onCancel: cancel },
		cancel,
		confirmedNotice: replay.confirmedNotice,
		dismissNotice: replay.dismissNotice,
	};
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
	return (
		typeof value === 'object' &&
		value !== null &&
		typeof (value as { then?: unknown }).then === 'function'
	);
}

/** The one pending run: its request (kept as `last` for the replay hook), its settle and its own promise. */
function pendingRuns<Request, Outcome>() {
	interface Pending {
		n: number;
		request: Request;
		resolve(o: Outcome | 'cancelled'): void;
		reject(error: unknown): void;
		sent?: PromiseLike<unknown>;
	}
	let pending: Pending | undefined;
	let last: Request | undefined;
	let counter = 0;
	return {
		start(
			request: Request,
			resolve: (o: Outcome | 'cancelled') => void,
			reject: (error: unknown) => void,
		) {
			pending = { n: ++counter, request, resolve, reject };
			last = request;
		},
		current: () => pending?.request,
		/** The pending run's number, to tell it from the one that replaced it. */
		id: () => (pending ? pending.n : 0),
		last: () => last,
		/** Keeps the promise `post` returned for the run `n`, if still pending. */
		sent(n: number, sent: PromiseLike<unknown>) {
			if (pending?.n === n) pending.sent = sent;
		},
		/** Settles the pending run; false when none was pending. */
		settle(outcome: Outcome | 'cancelled') {
			const current = pending;
			pending = undefined;
			current?.resolve(outcome);
			return current !== undefined;
		},
		/** Rejects the pending run with the error of its `post`. */
		reject(error: unknown) {
			const current = pending;
			pending = undefined;
			current?.reject(error);
		},
		/**
		 * Closes the pending run for a new one: it settles with its own
		 * promise's outcome (or error) when `post` returned one, else cancelled.
		 */
		replace() {
			const current = pending;
			pending = undefined;
			if (!current) return;
			const own = current.sent;
			if (!own) return current.resolve('cancelled');
			own.then(
				(value) =>
					current.resolve(
						value === undefined || asksStepUp(value)
							? 'cancelled'
							: (value as Outcome),
					),
				current.reject,
			);
		},
	};
}
