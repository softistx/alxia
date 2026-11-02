import { useCallback, useEffect, useRef } from 'react';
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

interface Waiting<Data> {
	resolve(answer: Data): void;
	reject(error: unknown): void;
}

/**
 * Ties one submission to its answer. `run(submit)` calls `submit` (usually
 * `() => fetcher.submit(...)`) and returns a Promise settled by the fetcher's
 * next new answer (see `useFetcherAnswer`): it resolves with the answer, or
 * rejects with an `Error` when `options.refusal` returns a message for it. An
 * answer the fetcher already held when `run` was called never settles it.
 *
 * A second `run` while one is pending rejects the older promise with a
 * `FetcherPromiseAborted` (`'superseded'`) and waits for the answer to the
 * newer one. An unmount rejects the pending promise with a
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

	useFetcherAnswer(fetcher, (answer) => {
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
	});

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
			const mine: Waiting<Data> = { resolve, reject };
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
