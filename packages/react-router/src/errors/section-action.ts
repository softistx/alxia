import { data } from 'react-router';
import type { ApiErrors } from './api-errors';
import { formRefusal } from './form-refusal';

/**
 * What a record route's action answers to one posted section (`intent`):
 * done, or refused with the form's message, the messages by form field, and
 * whether someone changed the record since it was read. Built by
 * `sectionAction`, read by `useSectionSave` and `useRowSave`
 * (`@softistx/alxia-react-router/fetcher`).
 */
export type SectionResult =
	| { ok: true; intent: string }
	| {
			ok: false;
			intent: string;
			/** The message for the form as a whole; empty when every issue found its field. */
			error: string;
			/** Messages by form field, already translated. */
			fieldErrors: Record<string, string>;
			/** Whether the API refused because the record changed since it was read. */
			stale: boolean;
	  };

/** What `sectionAction` takes besides the write. */
export interface SectionActionOptions {
	/** The form field an input path of the API's refusal belongs under, or `undefined` for none. */
	fieldOf: (path: string) => string | undefined;
	/** Whether the failure is the API's version conflict (the app's own check of its error). */
	isStale: (error: unknown) => boolean;
}

/**
 * Runs one section's write for a route's action: `{ ok: true, intent }`, or
 * the refusal `useSectionSave` shows (the API's field issues under the form
 * fields `fieldOf` names, a version conflict flagged by `isStale`), answered
 * with the refusal's status. A 401 and any other failure are thrown for the
 * error page, as `formRefusal` does.
 */
export async function sectionAction<L extends string>(
	errors: Pick<ApiErrors<L>, 'apiRefusal' | 'fieldErrors'>,
	language: L,
	intent: string,
	run: () => Promise<unknown>,
	{ fieldOf, isStale }: SectionActionOptions,
) {
	try {
		await run();
		return { ok: true, intent } satisfies SectionResult;
	} catch (error) {
		const { status, ...refusal } = formRefusal(
			errors,
			error,
			language,
			fieldOf,
		);
		return data(
			{
				ok: false,
				intent,
				stale: isStale(error),
				...refusal,
			} satisfies SectionResult,
			{ status },
		);
	}
}
