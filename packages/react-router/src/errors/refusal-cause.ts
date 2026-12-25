import type { ApiErrorEntryLike, ApiErrorLike } from './api-error';

/**
 * The only messages logged: GraphQL's own schema wording, which names types
 * and fields alone. Any other may quote what a user sent. Only the matched
 * text is kept, so a suggestion or anything appended to it is left out.
 */
const SCHEMA_MESSAGES = [
	/^Cannot return null for non-nullable field \w+\.\w+\.?$/,
	/^Cannot query field "\w+" on type "\w+"\.?/,
];

/** A response key, as GraphQL names one: anything else is not logged. */
const NAME = /^[_A-Za-z]\w*$/;

/** `people.nodes[].scale`: list positions left out, `''` for a path not to log. */
function fieldPath(path: ApiErrorEntryLike['path']): string {
	let named = '';
	for (const step of Array.isArray(path) ? path : []) {
		if (typeof step === 'number') named += '[]';
		else if (NAME.test(step)) named += named ? `.${step}` : step;
		else return '';
	}
	return named;
}

/**
 * What a log line adds to a refusal without a code, a defect the status alone
 * does not locate: ` at <path>`, and `: <message>` when it is GraphQL's own.
 * `''` for a refusal with a code, or with nothing safe to say. Never a value.
 */
export function refusalCause({ code, errors }: ApiErrorLike): string {
	const [first] = errors;
	if (code || !first) return '';
	const path = fieldPath(first.path);
	const reason = SCHEMA_MESSAGES.map(
		(pattern) => pattern.exec(first.message)?.[0],
	).find(Boolean);
	return `${path && ` at ${path}`}${reason ? `: ${reason}` : ''}`;
}
