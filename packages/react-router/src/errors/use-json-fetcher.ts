import { type FetcherWithComponents, useFetcher } from 'react-router';
import {
	FetcherPromiseAborted,
	FetcherPromiseNoAnswer,
	useFetcherPromise,
} from '../fetcher/use-fetcher-promise';

type AnswerOf<Action> = ReturnType<typeof useFetcher<Action>>['data'];

/** What a fetcher can post as JSON. */
export type JsonBody = Parameters<FetcherWithComponents<unknown>['submit']>[0];

/**
 * A fetcher posting JSON to its page's action (which reads it with
 * `readJson`, and answers `fetcherResult` or the like): `post` sends a
 * body, `busy` while it is in flight. `key` shares the fetcher between the
 * form that posts and the component that reads the answer; `action` posts to
 * another route's action instead (a resource route's, such as a
 * `notifications/poll`). `post` takes the target of one call as its second
 * argument (a list's rows each post to their own record's action).
 *
 * `post` resolves with the action's answer (a refusal included, so
 * `const answer = await post(body)` works), which `fetcher.data` holds too.
 * It settles once the fetcher is idle again (the loaders have revalidated).
 * It resolves with `undefined` when the call was replaced by a newer one, the
 * component unmounted, or the action answered nothing: a caller ignoring the
 * result needs no `catch`. A `submit` that throws still rejects.
 */
export function useJsonFetcher<Action, Body extends JsonBody = JsonBody>(
	key?: string,
	action?: string,
): {
	fetcher: ReturnType<typeof useFetcher<Action>>;
	post(body: Body, to?: string): Promise<AnswerOf<Action> | undefined>;
	busy: boolean;
} {
	const fetcher = useFetcher<Action>(key ? { key } : undefined);
	const run = useFetcherPromise<AnswerOf<Action>>(fetcher);
	const post = async (body: Body, to = action) => {
		try {
			return await run(() =>
				fetcher.submit(body, {
					method: 'post',
					encType: 'application/json',
					...(to ? { action: to } : {}),
				}),
			);
		} catch (error) {
			if (
				error instanceof FetcherPromiseAborted ||
				error instanceof FetcherPromiseNoAnswer
			)
				return undefined;
			throw error;
		}
	};
	return { fetcher, post, busy: fetcher.state !== 'idle' };
}
