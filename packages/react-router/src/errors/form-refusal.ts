import { isApiErrorLike } from './api-error';
import type { ApiErrors } from './api-errors';
import { fetcherRefusal } from './fetcher-result';
import type { RouteErrorOptions } from './route-error';

/** What `formRefusal` answers: a form's refusal, for a fetcher's action. */
export interface FormRefusal {
	/**
	 * The message for the form as a whole: the refusal's, or empty when every
	 * field issue found its form field.
	 */
	error: string;
	/** Messages by form field, already translated. */
	fieldErrors: Record<string, string>;
	/** The refusal's HTTP status. */
	status: number;
}

/**
 * A fetcher form's refusal (`fetcherRefusal`) with each field issue placed
 * under the form field `fieldOf` names for its input path (`undefined`: no
 * field). `error` is empty when every issue found its field, and keeps the
 * refusal's message for an issue with none, or when the API named no field.
 * An unreachable API or a non-API failure gives the refusal's message with
 * no field errors, as `fetcherRefusal` does; a 401 or any other failure is
 * thrown for the error page.
 */
export function formRefusal<L extends string>(
	errors: Pick<ApiErrors<L>, 'apiRefusal' | 'fieldErrors'>,
	error: unknown,
	language: L,
	fieldOf: (path: string) => string | undefined,
	route?: RouteErrorOptions,
): FormRefusal {
	const { message, status } = fetcherRefusal(errors, error, language, route);
	const fieldErrors: Record<string, string> = {};
	if (!isApiErrorLike(error)) return { error: message, fieldErrors, status };
	let unplaced = false;
	for (const [path, text] of Object.entries(
		errors.fieldErrors(error, language),
	)) {
		const field = fieldOf(path);
		if (field) fieldErrors[field] = text;
		else unplaced = true;
	}
	const placed = Object.keys(fieldErrors).length > 0;
	return { error: placed && !unplaced ? '' : message, fieldErrors, status };
}
