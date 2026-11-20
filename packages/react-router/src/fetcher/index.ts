/**
 * `@softistx/alxia-react-router/fetcher`: the hooks around a React Router fetcher's
 * answers, and the ones that keep a screen fresh while its page is visible.
 * `react` and `react-router` are its imports, and every hook renders on the
 * server (a load starts in the browser only).
 */

export {
	type AuthAnswer,
	type AuthRefusal,
	authRefusal,
} from './auth-refusal';
export type { SectionForm } from './section-form';
export {
	refusalOf,
	type SectionNotice,
	type SectionRefusal,
} from './section-save';
export {
	type DebouncedFetcher,
	type DebouncedFetcherOptions,
	type DebouncedFetcherState,
	useDebouncedFetcher,
} from './use-debounced-fetcher';
export { type AnswerSource, useFetcherAnswer } from './use-fetcher-answer';
export { useFetcherDone } from './use-fetcher-done';
export {
	FetcherPromiseAborted,
	FetcherPromiseNoAnswer,
	type FetcherPromiseOptions,
	useFetcherPromise,
} from './use-fetcher-promise';
export { type FormRefusalResult, useFormRefusal } from './use-form-refusal';
export {
	type RevalidateOnFocusOptions,
	useRevalidateOnFocus,
} from './use-revalidate-on-focus';
export { type RowSaveOptions, useRowSave } from './use-row-save';
export {
	type SectionSave,
	type SectionSaveOptions,
	useSectionSave,
} from './use-section-save';
export {
	useVisibleInterval,
	type VisibleIntervalOptions,
} from './use-visible-interval';
export { useVisibleRevalidation } from './use-visible-revalidation';
