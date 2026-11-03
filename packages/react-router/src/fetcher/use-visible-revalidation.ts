import { useRevalidator } from 'react-router';
import {
	useVisibleInterval,
	type VisibleIntervalOptions,
} from './use-visible-interval';

/**
 * Runs the current route's loaders again every `ms`, **only while the page is
 * visible**, and at once when a hidden page comes back after more than `ms`
 * (`useVisibleInterval` over React Router's `useRevalidator`). A revalidation
 * already in flight is not doubled. `enabled: false` stops it (a menu is open,
 * a change is in flight).
 */
export function useVisibleRevalidation(
	ms: number,
	options?: Pick<VisibleIntervalOptions, 'enabled'>,
): void {
	const revalidator = useRevalidator();
	useVisibleInterval(
		() => {
			if (revalidator.state === 'idle') void revalidator.revalidate();
		},
		ms,
		options,
	);
}
