import { useEffect, useMemo, useRef, useState } from 'react';
import { useRevalidator } from 'react-router';
import type { SectionResult } from '../errors/section-action';
import { useJsonFetcher } from '../errors/use-json-fetcher';
import { type SectionForm, useSectionErrors } from './section-form';
import {
	fieldErrorsOf,
	noticeOf,
	refusalOf,
	type SectionNotice,
} from './section-save';

/** What `useSectionSave` takes. */
export interface SectionSaveOptions<Values, Parsed> {
	/** The section's form (React Hook Form's `useForm()` result fits). */
	form: SectionForm<Values, Parsed>;
	/** The section's name: posted as `intent`, and what tells its answer from another section's. */
	intent: string;
	/** The API input of the section from the parsed values; `null` when nothing changed: nothing is posted and the edit ends. */
	toInput: (values: Parsed) => Record<string, unknown> | null;
	/** The record's form values as the page now reads them: the form is reset to them once a save went through. */
	record: Values;
	/** Ends the edit, after the form was reset. */
	onSaved: () => void;
	/** Called once a reload refilled the form from the record read again. */
	onRefilled?: () => void;
	/** The field to focus for a refused name that is no field itself (a stable function). */
	focusOf?: (name: string) => string;
}

/** What `useSectionSave` returns, for the section's component. */
export interface SectionSave {
	/** The form's submit handler. */
	onSubmit: (event?: never) => Promise<void> | void;
	/** A save is in flight. */
	busy: boolean;
	/** What to show above the fields (the app words and draws it), or `undefined`. */
	notice: SectionNotice | undefined;
	/** Puts the form back on the record (the section closes the form after). */
	onCancel: () => void;
}

/**
 * One section of a read-only record saved through its route's action
 * (`sectionAction`): the parsed values are posted as JSON with the section's
 * `intent`, and
 * - a field's refusal is put under the field, the first refused one focused;
 * - a stale version is the `notice`, the edit kept open, with a `reload`
 *   that revalidates the page and refills the form from the record read
 *   again;
 * - a save that went through resets the form with the record the page now
 *   reads and calls `onSaved`.
 *
 * It is headless: `notice` is data, drawn by the app's own component.
 */
export function useSectionSave<Values, Parsed>({
	form,
	intent,
	toInput,
	record,
	onSaved,
	focusOf,
	onRefilled,
}: SectionSaveOptions<Values, Parsed>): SectionSave {
	const { fetcher, post, busy } =
		useJsonFetcher<() => Promise<SectionResult>>();
	const revalidator = useRevalidator();
	const answer = fetcher.data?.intent === intent ? fetcher.data : undefined;
	// The answer a reload or a cancel put aside: it is shown no more.
	const [setAside, setSetAside] = useState<SectionResult>();
	const [reloading, setReloading] = useState(false);
	const shown = answer === setAside ? undefined : answer;

	const latest = useRef({ record, onSaved, onRefilled });
	latest.current = { record, onSaved, onRefilled };

	const errors = useMemo(() => fieldErrorsOf(shown), [shown]);
	useSectionErrors(form, errors, focusOf);

	// The fetcher is idle once the loaders ran again: `record` is the saved one.
	useEffect(() => {
		if (fetcher.state !== 'idle' || !answer?.ok) return;
		form.reset(latest.current.record);
		latest.current.onSaved();
	}, [fetcher.state, answer, form]);

	// The reload ends once the page read the record again: the router's state
	// reaches React in a transition, so the render that follows the click can
	// still say "idle" with the old record. It is over when the revalidation
	// was seen running and is idle again, when the record itself changed, or a
	// moment after the revalidation's promise resolved (a record that did not
	// change).
	const recordKey = JSON.stringify(record);
	const asked = useRef({ key: '', loading: false });
	const [settled, setSettled] = useState(false);
	const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(settleTimer.current), []);
	useEffect(() => {
		if (!reloading) return;
		if (revalidator.state === 'loading') {
			asked.current.loading = true;
			return;
		}
		if (!settled && !asked.current.loading && recordKey === asked.current.key) {
			return;
		}
		form.reset(latest.current.record);
		latest.current.onRefilled?.();
		setReloading(false);
		setSettled(false);
	}, [reloading, settled, revalidator.state, recordKey, form]);

	const notice = noticeOf(refusalOf(shown), () => {
		setSetAside(answer);
		asked.current = { key: recordKey, loading: false };
		setReloading(true);
		void Promise.resolve(revalidator.revalidate()).then(() => {
			settleTimer.current = setTimeout(() => setSettled(true), 100);
		});
	});

	return {
		onSubmit: form.handleSubmit((values) => {
			const input = toInput(values);
			if (!input) {
				form.reset(latest.current.record);
				latest.current.onSaved();
				return;
			}
			void post({ intent, ...input });
		}),
		busy,
		notice,
		onCancel: () => {
			setSetAside(answer);
			form.reset(latest.current.record);
		},
	};
}
