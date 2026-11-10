import type { FormErrors } from '../errors/form-errors';
import type { SectionResult } from '../errors/section-action';

/** The refusal of a section save. */
export type SectionRefusal = Extract<SectionResult, { ok: false }>;

/** The answer when it is a refusal, else `undefined`. */
export const refusalOf = (
	result: SectionResult | undefined,
): SectionRefusal | undefined => (result && !result.ok ? result : undefined);

/**
 * The messages to put under the section's fields. The rest of a refusal, and
 * a stale version, are the section's notice.
 */
export function fieldErrorsOf(
	result: SectionResult | undefined,
): FormErrors | undefined {
	const refusal = refusalOf(result);
	if (!refusal || refusal.stale) return undefined;
	return { fieldErrors: refusal.fieldErrors };
}

/**
 * What a section shows above its fields, as data for the app's own
 * component: a version conflict (`stale`: the record changed since it was
 * read, `reload` reads it again and refills the form), or the refusal's
 * message when it has one beyond the field messages.
 */
export type SectionNotice =
	| { kind: 'stale'; reload: () => void }
	| { kind: 'error'; message: string };

/** The notice of a refusal, or `undefined` when the field messages say it all. */
export function noticeOf(
	refusal: SectionRefusal | undefined,
	reload: () => void,
): SectionNotice | undefined {
	if (!refusal) return undefined;
	if (refusal.stale) return { kind: 'stale', reload };
	return refusal.error ? { kind: 'error', message: refusal.error } : undefined;
}
