import { useEffect, useRef } from 'react';
import type { SectionForm } from './section-form';
import { type SectionSave, useSectionSave } from './use-section-save';

/** What `useRowSave` takes. */
export interface RowSaveOptions<Values, Parsed> {
	/** The row's form. */
	form: SectionForm<Values, Parsed>;
	/** Whether the row is open (its key is the group's open one). */
	editing: boolean;
	/** The step the route's action takes (`update`): posted as `intent`, and what tells this row's answer from another's. */
	intent: string;
	/** The row's form values as the page now reads them. */
	record: Values;
	/** The row's version as the page now reads it. */
	version: number;
	/** The step's body (`{ id, input }`) from the parsed values and the version the row was opened on; `null` when nothing changed. */
	toRequest: (
		values: Parsed,
		version: number,
	) => Record<string, unknown> | null;
	/** Ends the edit once the save went through. */
	onSaved: () => void;
	/** The field to focus for a refused name that is no field itself (a stable function). */
	focusOf?: (name: string) => string;
}

/**
 * One row of an editable list saved through its route's action, as a section
 * is (`useSectionSave`): a field's refusal under the field, a stale version
 * as the row's `notice` with a reload, the form reset with the record the
 * page reads once saved. The row takes the record as the page reads it when
 * it opens (values and version), and a save posts the version it was opened
 * on, so a page read again meanwhile never turns a stale save into a fresh
 * one.
 */
export function useRowSave<Values, Parsed>({
	form,
	editing,
	intent,
	record,
	version,
	toRequest,
	onSaved,
	focusOf,
}: RowSaveOptions<Values, Parsed>): SectionSave {
	const openedOn = useRef<number>(undefined);
	const latest = useRef({ record, version });
	latest.current = { record, version };
	// Opening takes the record as it is now: the form was built on an older one.
	useEffect(() => {
		if (!editing) return;
		openedOn.current = latest.current.version;
		form.reset(latest.current.record);
	}, [editing, form]);
	return useSectionSave({
		form,
		intent,
		toInput: (values) => toRequest(values, openedOn.current ?? version),
		record,
		onSaved,
		...(focusOf ? { focusOf } : {}),
		// A reload read the record again: the row goes on from its version.
		onRefilled: () => {
			openedOn.current = latest.current.version;
		},
	});
}
