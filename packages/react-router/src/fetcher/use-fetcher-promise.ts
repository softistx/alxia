import { type RefObject, useCallback, useEffect, useRef } from 'react';
import { type AnswerSource, useFetcherAnswer } from './use-fetcher-answer';

/** What `useFetcherPromise` accepts. */
export interface FetcherPromiseOptions<Data> {
	/**
	 * Decides whether an answer is a refusal: the message (or the `Error`) the
	 * promise rejects with, `undefined` to resolve with the answer. Read from a
	 * ref, so a new function each render is fine. Without it every answer
	 * resolves.
	 */
	refusal?: (answer: Data) => string | Error | undefined;
	/**
	 * When the promise settles. `'idle'` (default): once the fetcher is idle
	 * again, the loaders revalidated. `'answer'`: as soon as the action has
	 * answered, while the loaders still revalidate, so a caller that the
	 * reload removes (a row's own delete) still hears the answer.
	 */
	settleOn?: 'idle' | 'answer';
}

/** The rejection of a call replaced by a newer one, or cut off by an unmount. */
export class FetcherPromiseAborted extends Error {
	override readonly name = 'FetcherPromiseAborted';
	readonly reason: 'superseded' | 'unmounted';
	constructor(reason: 'superseded' | 'unmounted') {
		super(
			reason === 'superseded'
				? 'useFetcherPromise: a newer call replaced this one before the fetcher answered'
				: 'useFetcherPromise: the component unmounted before the fetcher answered',
		);
		this.reason = reason;
	}
}

/**
 * The rejection of a call whose submission ended, the fetcher idle again,
 * without a new answer: the action answered `null`, `undefined` or the very
 * data the fetcher already held.
 */
export class FetcherPromiseNoAnswer extends Error {
	override readonly name = 'FetcherPromiseNoAnswer';
	constructor() {
		super(
			'useFetcherPromise: the submission ended without a new answer (the action answered null, undefined or the same data)',
		);
	}
}

interface Waiting<Data> {
	resolve(answer: Data): void;
	reject(error: unknown): void;
	/** The data the fetcher held when `run` was called. */
	readonly before: Data | undefined;
}

/**
 * `settleOn: 'answer'`: the action has answered once a `loading` fetcher holds
 * new data. `waiting` is read in the effect, so a call made since the render
 * is seen.
 */
function useEarlyAnswer<Data>(
	fetcher: AnswerSource<Data>,
	early: boolean,
	waiting: { readonly current: Waiting<Data> | null },
	settle: (answer: Data) => void,
): void {
	useEffect(() => {
		const pending = waiting.current;
		if (!early || !pending || fetcher.state !== 'loading') return;
		const answer = fetcher.data;
		if (answer === undefined || answer === null || answer === pending.before) {
			return;
		}
		settle(answer);
	});
}

/** Rejects a waiting call once the fetcher is idle again without an answer. */
function useNoAnswer<Data>(
	fetcher: AnswerSource<Data>,
	waiting: RefObject<Waiting<Data> | null>,
): void {
	// Runs after `useFetcherAnswer`'s effect: a new answer has already settled
	// the call, so a call still waiting once the fetcher is idle again, having
	// seen it busy, got no answer.
	const busy = useRef(false);
	const lastWaiting = useRef<Waiting<Data> | null>(null);
	useEffect(() => {
		const pending = waiting.current;
		if (pending !== lastWaiting.current) {
			lastWaiting.current = pending;
			busy.current = false;
		}
		if (!pending) return;
		if (fetcher.state !== 'idle') {
			busy.current = true;
			return;
		}
		if (!busy.current) return;
		busy.current = false;
		waiting.current = null;
		pending.reject(new FetcherPromiseNoAnswer());
	});
}

/**
 * Ties one submission to its answer. `run(submit)` calls `submit` (usually
 * `() => fetcher.submit(...)`) and returns a Promise settled by the fetcher's
 * next new answer (see `useFetcherAnswer`): it resolves with the answer, or
 * rejects with an `Error` when `options.refusal` returns a message for it. An
 * answer the fetcher already held when `run` was called never settles it.
 * With `settleOn: 'answer'` it settles earlier, on the action's answer while
 * the fetcher is still `loading`.
 *
 * A second `run` while one is pending rejects the older promise with a
 * `FetcherPromiseAborted` (`'superseded'`) and waits for the answer to the
 * newer one. A submission that ends, the fetcher idle again, without a new
 * answer (the action answered `null`, `undefined` or the same data) rejects
 * it with a `FetcherPromiseNoAnswer`. An unmount rejects the pending promise with a
 * `FetcherPromiseAborted` (`'unmounted'`). A `submit` that throws (or whose
 * promise rejects) rejects the promise with that error, and so does a
 * `refusal` that throws. `run` is stable.
 *
 * Catch every promise `run` returns: an abort rejects it, and one nobody
 * handles is an unhandled rejection. Ignore the aborts with
 * `.catch((e) => { if (!(e instanceof FetcherPromiseAborted)) throw e; })`.
 */
export function useFetcherPromise<Data>(
	fetcher: AnswerSource<Data>,
	options: FetcherPromiseOptions<Data> = {},
): (submit: () => void | Promise<unknown>) => Promise<Data> {
	const waiting = useRef<Waiting<Data> | null>(null);
	const refusal = useRef(options.refusal);
	refusal.current = options.refusal;
	const early = options.settleOn === 'answer';
	const held = useRef(fetcher.data);
	held.current = fetcher.data;

	const settle = (answer: Data) => {
		const pending = waiting.current;
		if (!pending) return;
		waiting.current = null;
		let refused: string | Error | undefined;
		try {
			refused = refusal.current?.(answer);
		} catch (error) {
			pending.reject(error);
			return;
		}
		if (refused === undefined) pending.resolve(answer);
		else
			pending.reject(
				typeof refused === 'string' ? new Error(refused) : refused,
			);
	};

	useFetcherAnswer(fetcher, (answer) => {
		// An answer handed over early may reach idle after a newer `run`.
		if (early && answer === waiting.current?.before) return;
		settle(answer);
	});

	useEarlyAnswer(fetcher, early, waiting, settle);

	useNoAnswer(fetcher, waiting);

	useEffect(
		() => () => {
			const pending = waiting.current;
			waiting.current = null;
			pending?.reject(new FetcherPromiseAborted('unmounted'));
		},
		[],
	);

	return useCallback((submit) => {
		waiting.current?.reject(new FetcherPromiseAborted('superseded'));
		return new Promise<Data>((resolve, reject) => {
			const mine: Waiting<Data> = { resolve, reject, before: held.current };
			waiting.current = mine;
			const fail = (error: unknown) => {
				if (waiting.current === mine) waiting.current = null;
				reject(error);
			};
			try {
				Promise.resolve(submit()).catch(fail);
			} catch (error) {
				fail(error);
			}
		});
	}, []);
}
