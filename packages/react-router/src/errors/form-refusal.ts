import { isApiErrorLike } from './api-error';
import type { ApiErrors } from './api-errors';
import { fetcherRefusal } from './fetcher-result';
import { formMessage, placeFieldErrors } from './field-placement';
import type { RouteErrorOptions } from './route-error';

/** What `apiErrors.formRefusal` answers: a form's refusal, for a fetcher's action. */
export interface FormRefusal {
	/**
	 * The message for the form as a whole: empty when every field issue found
	 * its form field, else the refusal's message followed by the messages of
	 * the issues that found none, each sentence once (as `submitForm`'s
	 * `formError`).
	 */
	error: string;
	/** Messages by form field, already translated. */
	fieldErrors: Record<string, string>;
	/** The refusal's HTTP status. */
	status: number;
}

/**
 * A fetcher form's refusal (`fetcherRefusal`) with each field issue placed
 * under the form field `fieldOf` names for its input path. `error` is empty
 * when every issue found its field, else the refusal's message with the
 * messages of the unplaced issues. An unreachable API gives the unavailable
 * message with no field errors, as `fetcherRefusal` does; a 401 or any other
 * failure is thrown for the error page.
 */
export function formRefusal<L extends string>(
	errors: Pick<ApiErrors<L>, 'apiRefusal' | 'fieldErrors'>,
	error: unknown,
	language: L,
	fieldOf: (path: string) => string | undefined,
	route?: RouteErrorOptions,
): FormRefusal {
	const { message, status } = fetcherRefusal(errors, error, language, route);
	if (!isApiErrorLike(error))
		return { error: message, fieldErrors: {}, status };
	const { byField, unplaced } = placeFieldErrors(
		errors,
		error,
		language,
		fieldOf,
	);
	return {
		error:
			Object.keys(byField).length && !unplaced.length
				? ''
				: formMessage(message, unplaced),
		fieldErrors: byField,
		status,
	};
}
