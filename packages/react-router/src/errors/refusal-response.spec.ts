import { describe, expect, test } from 'bun:test';
import { plainErrors, refusal, strictErrors } from '../../test/errors/refusal';

const ROWS = [
	['todos.errors.title-taken', 'taken', 409],
	['todos.errors.not-found', 'gone', 404],
] as const;
const options = { language: 'en', fallbackStatus: 400 } as const;

describe('refusalResponse', () => {
	const errors = plainErrors();

	test('a code in the table: its route code and status, the worded message', () => {
		const answer = errors.refusalResponse(
			refusal('todos.errors.title-taken', 'x'),
			ROWS,
			options,
		);
		expect(answer.data).toEqual({
			error: 'taken',
			message: 'Another todo already has this title.',
		});
		expect(answer.init?.status).toBe(409);
	});

	test('the first matching row wins', () => {
		const answer = errors.refusalResponse(
			refusal('todos.errors.not-found', 'x'),
			[...ROWS, ['todos.errors.not-found', 'later', 410]],
			options,
		);
		expect([answer.data.error, answer.init?.status]).toEqual(['gone', 404]);
	});

	test('an unreachable API is down, with a 503', () => {
		const answer = errors.refusalResponse(
			new Response(null, { status: 503 }),
			ROWS,
			{ ...options, language: 'fr' },
		);
		expect(answer.data).toEqual({
			error: 'down',
			message: 'Le service est indisponible.',
		});
		expect(answer.init?.status).toBe(503);
	});

	test('any other API refusal is failed, with the fallback status', () => {
		for (const code of ['todos.errors.other', undefined]) {
			const answer = errors.refusalResponse(
				refusal(code, 'Nope', {}, 500),
				ROWS,
				options,
			);
			expect(answer.data).toEqual({ error: 'failed', message: 'Nope' });
			expect(answer.init?.status).toBe(400);
		}
	});

	test('a failed message is worded as apiRefusal words it', () => {
		const answer = strictErrors().refusalResponse(
			refusal('BAD_USER_INPUT', 'Raw'),
			[],
			options,
		);
		expect(answer.data.message).toBe('This request could not be processed.');
	});

	test('anything else is rethrown', () => {
		for (const error of [
			new Error('boom'),
			new Response(null, { status: 404 }),
			undefined,
		]) {
			let thrown: unknown = 'none';
			try {
				errors.refusalResponse(error, ROWS, options);
			} catch (caught) {
				thrown = caught;
			}
			expect(thrown).toBe(error);
		}
	});

	test('the route codes are a typed union', () => {
		const answer = errors.refusalResponse(
			refusal('todos.errors.title-taken', 'x'),
			ROWS,
			options,
		);
		const code: 'taken' | 'gone' | 'down' | 'failed' = answer.data.error;
		// @ts-expect-error 'other' is not one of the route's codes
		const wrong: typeof answer.data.error = 'other';
		expect([code, String(wrong)]).toEqual(['taken', 'other']);
	});
});
