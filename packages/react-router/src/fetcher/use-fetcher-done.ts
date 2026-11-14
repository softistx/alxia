import { useEffect, useRef } from 'react';
import type { AnswerSource } from './use-fetcher-answer';

/**
 * Runs `onDone` once for each new answer of a fetcher that `isDone` accepts:
 * a save that succeeded, to close the dialog or section that sent it. A
 * fetcher keeps its last data, so an effect on `fetcher.data` alone fires
 * again when the dialog opens again; here the data present at mount counts as
 * handled, and each answer is handled once, whether `isDone` accepts it or not
 * (a refusal is not replayed when a later render flips the predicate).
 *
 * The answer is looked at while `fetcher.state` is `'idle'` only. `isDone` and
 * `onDone` are read from refs, so a new function each render never re-fires
 * the hook, and the latest ones run.
 */
export function useFetcherDone<Data>(
	fetcher: AnswerSource<Data>,
	isDone: (data: Data) => boolean,
	onDone: () => void,
): void {
	const handled = useRef<unknown>(fetcher.data);
	const predicate = useRef(isDone);
	const callback = useRef(onDone);
	predicate.current = isDone;
	callback.current = onDone;
	const { state, data } = fetcher;
	useEffect(() => {
		if (state !== 'idle' || data === handled.current) {
			return;
		}
		handled.current = data;
		if (data !== undefined && data !== null && predicate.current(data)) {
			callback.current();
		}
	}, [state, data]);
}
