import { type JsonBody, useJsonFetcher } from '../../errors/use-json-fetcher';
import {
	FetcherPromiseAborted,
	useFetcherPromise,
} from '../../fetcher/use-fetcher-promise';

/** What the sign-in and link actions answer a JSON post (`formError`, `retryAfter`, `fieldErrors.email`). */
export interface LinkAnswer {
	readonly formError?: string;
	readonly retryAfter?: number;
	readonly fieldErrors?: { readonly email?: string };
}

/** The refusal a sign-in or link form takes: `{ form, retryAfter, email }`. */
export interface LinkRefusal {
	readonly form?: string;
	readonly retryAfter?: number;
	readonly email?: string;
}

/**
 * The answer as a form's refusal, or `undefined` when it refused nothing
 * (or there is no answer). `formError` becomes `form`, `fieldErrors.email`
 * becomes `email`, `retryAfter` is kept; absent fields are left out.
 */
export function refusalOf(
	answer: LinkAnswer | null | undefined,
): LinkRefusal | undefined {
	if (!answer) return undefined;
	const { formError, retryAfter, fieldErrors } = answer;
	if (!formError && retryAfter === undefined && !fieldErrors?.email)
		return undefined;
	return {
		...(fieldErrors?.email ? { email: fieldErrors.email } : {}),
		...(formError ? { form: formError } : {}),
		...(retryAfter !== undefined ? { retryAfter } : {}),
	};
}

/** Where a `useLinkPost` post goes. */
export interface LinkPostOptions {
	/** Another route's action (a resource route's, such as `/auth/resend`); the page's own when absent. */
	readonly action?: string;
}

/**
 * Posts JSON to the page's action, or to another route's with
 * `useLinkPost({ action })` (a component rendered on every page, such as a
 * banner), and resolves the form's refusal (`refusalOf` of the answer), or
 * `undefined` when nothing was refused or a navigation aborted the post. Any
 * other failure rejects. `send(body, { action })` targets one call, like
 * `useJsonFetcher`'s `post(body, to)`. `busy` while the post is in flight.
 */
export function useLinkPost(options: LinkPostOptions = {}): {
	send(body: JsonBody, to?: LinkPostOptions): Promise<LinkRefusal | undefined>;
	busy: boolean;
} {
	const { fetcher, post, busy } = useJsonFetcher<LinkAnswer>(
		undefined,
		options.action,
	);
	const ask = useFetcherPromise(fetcher);
	const send = (body: JsonBody, to?: LinkPostOptions) =>
		ask(() => post(body, to?.action ?? options.action)).then(
			refusalOf,
			(error) => {
				if (!(error instanceof FetcherPromiseAborted)) throw error;
				return undefined;
			},
		);
	return { send, busy };
}
