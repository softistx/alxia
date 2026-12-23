import { describe, expect, test } from 'bun:test';
import { refusal, strictErrors } from '../../test/errors/refusal';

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
		expect(errors.formRefusal(invalid('input.title'), 'fr', fieldOf)).toEqual({
			error: '',
			fieldErrors: { title: 'Obligatoire.' },
			status: 400,
		});
	});

	test('an unmapped issue keeps the dialog message beside the placed ones', () => {
		const result = errors.formRefusal(
			invalid('input.title', 'items.0'),
			'fr',
			fieldOf,
		);
		expect(result.fieldErrors).toEqual({ title: 'Obligatoire.' });
		expect(result.error).toBe('Refused Obligatoire.');
	});

	test('unmapped issues with the same wording are said once', () => {
		const result = errors.formRefusal(
			invalid('items.0', 'items.1'),
			'fr',
			fieldOf,
		);
		expect(result.error).toBe('Refused Obligatoire.');
	});

	test('a refusal with no field issue is the dialog message', () => {
		const result = errors.formRefusal(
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
		const result = errors.formRefusal(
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
			errors.formRefusal(refusal(undefined, 'x', {}, 401), 'en', fieldOf),
		).toThrow();
		expect(() =>
			errors.formRefusal(new Error('boom'), 'en', fieldOf),
		).toThrow();
	});
});
