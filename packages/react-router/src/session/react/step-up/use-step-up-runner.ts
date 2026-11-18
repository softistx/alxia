import { useEffect, useRef, useState } from 'react';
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
 * `post` and `run` keep a stable identity enough for event handlers: `run`
 * reads the latest `post`. Not tied to a UI library: `dialogProps` are plain.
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
} {
	type Pending = {
		request: Request;
		settle(outcome: Outcome | 'cancelled'): void;
	};
	const pending = useRef<Pending | undefined>(undefined);
	const poster = useRef(post);
	poster.current = post;
	const [busy, setBusy] = useState(false);

	const replay = useStepUpReplay<Request>({
		answer,
		action: pending.current?.request,
		replay() {
			if (pending.current) void poster.current(pending.current.request);
		},
		request,
		confirm,
		...(spendsCode ? { spendsCode } : {}),
	});

	useEffect(() => {
		if (answer === undefined || !pending.current || asksStepUp(answer)) return;
		const { settle } = pending.current;
		pending.current = undefined;
		setBusy(false);
		settle(answer as Outcome);
	}, [answer]);

	function drop() {
		const current = pending.current;
		pending.current = undefined;
		setBusy(false);
		current?.settle('cancelled');
	}

	// Stable for handlers: only refs and setters inside.
	const runRef = useRef(
		(req: Request) =>
			new Promise<Outcome | 'cancelled'>((resolve) => {
				// A replaced run is settled, never left hanging.
				pending.current?.settle('cancelled');
				pending.current = { request: req, settle: resolve };
				setBusy(true);
				void poster.current(req);
			}),
	);

	const cancel = () => {
		replay.cancel();
		drop();
	};
	return {
		run: runRef.current,
		busy,
		dialogProps: { ...replay.dialogProps, onCancel: cancel },
		cancel,
	};
}
