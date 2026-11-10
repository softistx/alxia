import { useEffect } from 'react';
import type { FormErrors } from '../errors/form-errors';

/**
 * What the section hooks use of a form: React Hook Form's `useForm()` result
 * fits as it is, and so does any form with these four methods.
 */
export interface SectionForm<Values, Parsed> {
	handleSubmit(
		onValid: (values: Parsed) => unknown,
	): (event?: never) => Promise<void> | void;
	reset(values?: Values): void;
	setError(name: never, error: { type: string; message: string }): void;
	setFocus(name: never): void;
}

const same = (name: string) => name;

/** The refused field that comes first in the page, by its input's `name`. */
function firstInPage(names: string[]): string | undefined {
	if (typeof document === 'undefined') return names[0];
	const found: { name: string; node: Element }[] = [];
	for (const name of names) {
		const node = document.getElementsByName(name)[0];
		if (node) found.push({ name, node });
	}
	found.sort((a, b) =>
		a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING
			? -1
			: 1,
	);
	return found[0]?.name ?? names[0];
}

/**
 * Puts a refusal on the form: a message under each refused field
 * (`type: 'server'`), the first of them focused, and the form's own message on
 * `root.server`. `focusOf` (a stable function) names the field to focus for a
 * refused name that is no registered field itself.
 */
export function useSectionErrors<Values, Parsed>(
	form: SectionForm<Values, Parsed>,
	errors: FormErrors | undefined,
	focusOf: (name: string) => string = same,
): void {
	useEffect(() => {
		if (!errors) return;
		const fields = Object.entries(errors.fieldErrors ?? {});
		for (const [name, message] of fields) {
			form.setError(name as never, { type: 'server', message });
		}
		const first = firstInPage(fields.map(([name]) => name));
		if (first) form.setFocus(focusOf(first) as never);
		if (errors.formError) {
			form.setError('root.server' as never, {
				type: 'server',
				message: errors.formError,
			});
		}
	}, [errors, form, focusOf]);
}
