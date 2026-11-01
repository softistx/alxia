import { useMemo } from 'react';
import type { FormErrors } from '../errors/form-errors';

/**
 * What a form's fetcher answers: a done step (`ok: true`), or a refusal
 * (`formRefusal`, or `fetcherResult` with its `error`) that may carry the
 * form's field errors.
 */
export type FormRefusalResult =
	| { ok: true }
	| { ok?: false; fieldErrors?: Record<string, string>; error?: string };

/**
 * The refusal of a form's last answer as its `FormErrors`: `undefined` for
 * no answer, a done step, or a refusal with no `fieldErrors` (a toast's
 * message, not the form's). Stable for one answer.
 */
export function useFormRefusal(
	result: FormRefusalResult | undefined,
): FormErrors | undefined {
	return useMemo(
		() =>
			result && !result.ok && result.fieldErrors
				? {
						fieldErrors: result.fieldErrors,
						formError: result.error || undefined,
					}
				: undefined,
		[result],
	);
}
