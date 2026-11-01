import type { ApiErrorLike } from './api-error';
import type { ApiErrors } from './api-errors';

/**
 * The field messages of a refusal placed under the form fields `fieldOf`
 * names for their input paths: `byField`, and the messages of the paths it
 * names no field for (`unplaced`).
 */
export function placeFieldErrors<L extends string>(
	errors: Pick<ApiErrors<L>, 'fieldErrors'>,
	error: ApiErrorLike,
	language: L,
	fieldOf: (path: string) => string | undefined,
): { byField: Record<string, string>; unplaced: string[] } {
	const byField: Record<string, string> = {};
	const unplaced: string[] = [];
	for (const [path, message] of Object.entries(
		errors.fieldErrors(error, language),
	)) {
		const field = fieldOf(path);
		if (field) byField[field] = message;
		else unplaced.push(message);
	}
	return { byField, unplaced };
}
