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
	post(request: Request): void | Promise<void>;
}

/**
 * Runs sensitive actions as promises. `run(request)` posts the request and
 * resolves with the answer that settles it, or with `'cancelled'` when the
 * step-up dialog is cancelled or another `run` replaces it. An answer asking
 * for a step-up opens the dialog and keeps the promise pending; once the
 * session is confirmed the same request is posted again and its answer
 * settles the run. One dialog serves every feature that shares the runner.
 *
 * `run` keeps one identity for the life of the component and reads the latest
 * `post`. Not tied to a UI library: `dialogProps` are plain.
 *
 * One runner is backed by one fetcher key (one fetcher): a new submit on a
 * fetcher supersedes the one in flight, so the answer of a replaced run never
 * arrives to settle the run that replaced it. A run pending when the component
 * unmounts resolves as `'cancelled'`, and so does a run whose `post` throws or
 * rejects (the error is not rethrown: handle it in `post` when it matters). When the step-up spent the action's own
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
} {
	const runs = useRef(pendingRuns<Request, Outcome>()).current;
	const poster = useRef(post);
	poster.current = post;
	const [busy, setBusy] = useState(false);
	const mounted = useRef(true);
	const latest = useRef(answer);
	latest.current = answer;
	// The answer held when the pending run started: it is not that run's answer.
	const seen = useRef<unknown>(undefined);
	const cancelReplay = useRef<() => void>(() => {});
	const finishRef = useRef<(o: Outcome | 'cancelled') => void>(() => {});

	// A post that throws or rejects settles its run as 'cancelled'.
	const send = useCallback(
		(req: Request) => {
			const fail = () => {
				if (runs.current() !== req) return;
				cancelReplay.current();
				finishRef.current('cancelled');
			};
			try {
				const sent = poster.current(req);
				if (sent) sent.then(undefined, fail);
			} catch {
				fail();
			}
		},
		[runs],
	);

	const replay = useStepUpReplay<Request>({
		// Only the answers of the pending run can open the step-up dialog.
		answer:
			runs.current() !== undefined && answer !== seen.current
				? answer
				: undefined,
		action: runs.last(),
		replay() {
			const current = runs.current();
			if (current !== undefined) send(current);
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
			new Promise<Outcome | 'cancelled'>((resolve) => {
				// A replaced run is settled and its step-up closed, never left hanging.
				runs.settle('cancelled');
				cancelReplay.current();
				seen.current = latest.current;
				runs.start(req, resolve);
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
	};
}

/** The one pending run: its request (kept as `last` for the replay hook) and its settle. */
function pendingRuns<Request, Outcome>() {
	let pending:
		| { request: Request; resolve(o: Outcome | 'cancelled'): void }
		| undefined;
	let last: Request | undefined;
	return {
		start(request: Request, resolve: (o: Outcome | 'cancelled') => void) {
			pending = { request, resolve };
			last = request;
		},
		current: () => pending?.request,
		last: () => last,
		/** Settles the pending run; false when none was pending. */
		settle(outcome: Outcome | 'cancelled') {
			const current = pending;
			pending = undefined;
			current?.resolve(outcome);
			return current !== undefined;
		},
	};
}
