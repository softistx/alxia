// `useSectionSave` and `useRowSave` take any form with four methods: React
// Hook Form's `useForm()` result must fit `SectionForm`, and a form missing
// one of them must not.

import type {
	SectionForm,
	SectionSave,
} from '@softistx/alxia-react-router/fetcher';
import { type UseFormReturn, useForm } from 'react-hook-form';

type Values = { name: string; age: number };

declare const rhf: UseFormReturn<Values, unknown, Values>;
export const fits: SectionForm<Values, Values> = rhf;

// A form whose `useForm` transforms its output still fits.
declare const transforming: UseFormReturn<Values, unknown, { name: string }>;
export const fitsTransformed: SectionForm<Values, { name: string }> =
	transforming;

export const fromHook = () => {
	const form: SectionForm<Values, Values> = useForm<Values>();
	return form;
};

declare const noFocus: Omit<UseFormReturn<Values, unknown, Values>, 'setFocus'>;
// @ts-expect-error a form with no `setFocus` is refused
export const missing: SectionForm<Values, Values> = noFocus;

// The save's `onSubmit` takes a form event, so it fits a `<form onSubmit>`
// handler without a cast. The handler type is written structurally: this
// fixture compiles in a consumer-like install, where `@types/react` is the
// consumer's own and not a dependency of the package.
type FormSubmitHandler = (event: {
	nativeEvent: Event;
	currentTarget: EventTarget;
	target: EventTarget;
	bubbles: boolean;
	cancelable: boolean;
	defaultPrevented: boolean;
	eventPhase: number;
	isTrusted: boolean;
	timeStamp: number;
	type: string;
	preventDefault(): void;
	isDefaultPrevented(): boolean;
	stopPropagation(): void;
	isPropagationStopped(): boolean;
	persist(): void;
}) => void;

declare const save: SectionSave;
export const asFormHandler: FormSubmitHandler = save.onSubmit;
