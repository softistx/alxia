import { type RefObject, useEffect, useRef, useState } from 'react';
import { useRevalidator } from 'react-router';
import type { SectionForm } from './section-form';

/**
 * The reload of a stale section: `reload()` revalidates the page, then
 * refills the form from the record read again and calls `onRefilled`.
 *
 * It ends once the page read the record again: the router's state reaches
 * React in a transition, so the render that follows the click can still say
 * "idle" with the old record. It is over when the revalidation was seen
 * running and is idle again, when the record itself changed, or a moment
 * after the revalidation's promise resolved (a record that did not change).
 */
export function useSectionReload<Values, Parsed>(
	form: SectionForm<Values, Parsed>,
	record: Values,
	latest: RefObject<{ record: Values; onRefilled: (() => void) | undefined }>,
): () => void {
	const revalidator = useRevalidator();
	const [reloading, setReloading] = useState(false);
	const [settled, setSettled] = useState(false);
	const recordKey = JSON.stringify(record);
	const asked = useRef({ key: '', loading: false });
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
	}, [reloading, settled, revalidator.state, recordKey, form, latest]);
	return () => {
		asked.current = { key: recordKey, loading: false };
		setReloading(true);
		void Promise.resolve(revalidator.revalidate()).then(() => {
			settleTimer.current = setTimeout(() => setSettled(true), 100);
		});
	};
}
