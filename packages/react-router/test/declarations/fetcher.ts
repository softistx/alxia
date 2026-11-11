// `useSectionSave` and `useRowSave` take any form with four methods: React
// Hook Form's `useForm()` result must fit `SectionForm`, and a form missing
// one of them must not.

import type { SectionForm, SectionSave } from '@alxia/react-router/fetcher';
import { createElement, type FormEventHandler } from 'react';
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

// The save's `onSubmit` takes a form event, so it fits `<form onSubmit>` and
// a component's `FormEventHandler` prop without a cast.
declare const save: SectionSave;
export const asFormHandler: FormEventHandler<HTMLFormElement> = save.onSubmit;
export const asForm = () => createElement('form', { onSubmit: save.onSubmit });
