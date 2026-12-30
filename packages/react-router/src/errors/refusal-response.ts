import { data } from 'react-router';
import { isApiErrorLike } from './api-error';
import type { ApiErrors } from './api-errors';

/** One row of `refusalResponse`'s table: an API code, the route's code for it, its status. */
export type RefusalRow<Code extends string> = readonly [
	apiCode: string,
	code: Code,
	status: number,
];

/** What `refusalResponse` takes after its table. */
export interface RefusalResponseOptions<L extends string> {
	/** The language the message is worded in. */
	readonly language: L;
	/** The status of an API refusal no row names (`failed`). */
	readonly fallbackStatus: number;
}

/** A resource route's coded refusal: the body a JSON fetcher reads, with its status. */
export type RefusalResponse<Code extends string> = ReturnType<
	typeof data<{ error: Code | 'down' | 'failed'; message: string }>
>;

/**
 * What a resource route answers for what an API call threw: the first row
 * whose API code is the refusal's gives the route's code and status; an API it
 * cannot reach is `down` with a 503; any other refusal of the API is `failed`
 * with `fallbackStatus`. Anything else is a bug and is rethrown.
 */
export function refusalResponse<L extends string, Code extends string>(
	errors: Pick<ApiErrors<L>, 'apiRefusal'>,
	error: unknown,
	rows: readonly RefusalRow<Code>[],
	{ language, fallbackStatus }: RefusalResponseOptions<L>,
): RefusalResponse<Code> {
	const refusal = errors.apiRefusal(error, language);
	if (!refusal) throw error;
	const { message } = refusal;
	const answer = (code: Code | 'down' | 'failed', status: number) =>
		data({ error: code, message }, { status });
	// A refusal that is not the API's own is an API it cannot reach.
	if (!isApiErrorLike(error)) return answer('down', 503);
	const row = rows.find(([apiCode]) => apiCode === error.code);
	return row ? answer(row[1], row[2]) : answer('failed', fallbackStatus);
}
