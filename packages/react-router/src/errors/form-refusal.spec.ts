import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { refusal, strictErrors } from '../../test/errors/refusal';
import type { FormErrors } from './form-errors';
import { formRefusal } from './form-refusal';
import { type FormRefusalResult, useFormRefusal } from './use-form-refusal';

const errors = strictErrors();
const INVALID = 'validation.errors.invalid-input';

const fieldOf = (path: string): string | undefined =>
	path.startsWith('input.') ? path.slice('input.'.length) : undefined;

const invalid = (...paths: string[]) =>
	refusal(INVALID, 'Refused', {
		http: { status: 400 },
		fields: paths.map((path) => ({
			path,
			code: 'validation.errors.required',
			message: 'x',
		})),
	});

describe('formRefusal', () => {
	test('a placed field issue is under its field, with no dialog message', () => {
		expect(formRefusal(errors, invalid('input.title'), 'fr', fieldOf)).toEqual({
			error: '',
			fieldErrors: { title: 'Obligatoire.' },
			status: 400,
		});
	});

	test('an unmapped issue keeps the dialog message beside the placed ones', () => {
		const result = formRefusal(
			errors,
			invalid('input.title', 'items.0'),
			'fr',
			fieldOf,
		);
		expect(result.fieldErrors).toEqual({ title: 'Obligatoire.' });
		expect(result.error).not.toBe('');
	});

	test('a refusal with no field issue is the dialog message', () => {
		const result = formRefusal(
			errors,
			refusal('todos.errors.title-taken', 'x', { http: { status: 409 } }),
			'en',
			fieldOf,
		);
		expect(result).toEqual({
			error: 'Another todo already has this title.',
			fieldErrors: {},
			status: 409,
		});
	});

	test('an unreachable API is the unavailable message, as fetcherRefusal says it', () => {
		const result = formRefusal(
			errors,
			new Response('x', { status: 503 }),
			'en',
			fieldOf,
		);
		expect(result).toEqual({
			error: 'The service is unavailable.',
			fieldErrors: {},
			status: 503,
		});
	});

	test('a 401 or another failure is thrown for the error page', () => {
		expect(() =>
			formRefusal(errors, refusal(undefined, 'x', {}, 401), 'en', fieldOf),
		).toThrow();
		expect(() =>
			formRefusal(errors, new Error('boom'), 'en', fieldOf),
		).toThrow();
	});

	test('the ApiErrors method answers the same', () => {
		const error = invalid('input.title');
		expect(errors.formRefusal(error, 'fr', fieldOf)).toEqual(
			formRefusal(errors, error, 'fr', fieldOf),
		);
	});
});

describe('useFormRefusal', () => {
	const read = (result: FormRefusalResult | undefined) => {
		let out: FormErrors | undefined;
		const Probe = () => {
			out = useFormRefusal(result);
			return null;
		};
		renderToString(createElement(Probe));
		return out;
	};

	test('is the form errors of a refusal that carries field errors', () => {
		expect(read({ fieldErrors: { title: 'Required' }, error: '' })).toEqual({
			fieldErrors: { title: 'Required' },
			formError: undefined,
		});
		expect(read({ fieldErrors: { title: 'Required' }, error: 'Also' })).toEqual(
			{
				fieldErrors: { title: 'Required' },
				formError: 'Also',
			},
		);
	});

	test('is undefined for no answer, a done step or a refusal with no field errors', () => {
		expect(read(undefined)).toBeUndefined();
		expect(read({ ok: true })).toBeUndefined();
		expect(read({ error: 'Down' })).toBeUndefined();
	});
});
