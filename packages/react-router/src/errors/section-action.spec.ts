import { describe, expect, test } from 'bun:test';
import { refusal, strictErrors } from '../../test/errors/refusal';
import { sectionAction } from './section-action';

const errors = strictErrors();
const INVALID = 'validation.errors.invalid-input';
const options = {
	fieldOf: (path: string) =>
		path.startsWith('input.') ? path.slice('input.'.length) : undefined,
	isStale: (error: unknown) =>
		error instanceof Error && error.message === 'stale',
};

/** The `data()` the helper answers: its payload and status. */
const unwrap = (result: unknown) => {
	const { data, init } = result as {
		data: unknown;
		init: { status: number };
	};
	return { data, status: init.status };
};

describe('sectionAction', () => {
	test('a write that went through answers ok with the intent', async () => {
		const result = await sectionAction(
			errors,
			'en',
			'identity',
			async () => 1,
			options,
		);
		expect(result).toEqual({ ok: true, intent: 'identity' });
	});

	test('a refusal answers its field messages, the intent and the status', async () => {
		const result = await sectionAction(
			errors,
			'fr',
			'identity',
			async () => {
				throw refusal(INVALID, 'Refused', {
					http: { status: 400 },
					fields: [
						{
							path: 'input.title',
							code: 'validation.errors.required',
							message: 'x',
						},
					],
				});
			},
			options,
		);
		expect(unwrap(result)).toEqual({
			status: 400,
			data: {
				ok: false,
				intent: 'identity',
				stale: false,
				error: '',
				fieldErrors: { title: 'Obligatoire.' },
			},
		});
	});

	test('a failure the app calls stale is flagged', async () => {
		const result = await sectionAction(
			errors,
			'en',
			'identity',
			async () => {
				throw refusal('todos.errors.title-taken', 'x', {
					http: { status: 409 },
				});
			},
			{ ...options, isStale: () => true },
		);
		const { data, status } = unwrap(result);
		expect(status).toBe(409);
		expect(data).toMatchObject({ ok: false, intent: 'identity', stale: true });
	});

	test('a 401 is thrown for the error page', async () => {
		const unauthenticated = refusal(undefined, 'No session', {}, 401);
		await expect(
			sectionAction(
				errors,
				'en',
				'identity',
				async () => {
					throw unauthenticated;
				},
				options,
			),
		).rejects.toBeDefined();
	});

	test('an unknown failure is thrown, not answered', async () => {
		await expect(
			sectionAction(
				errors,
				'en',
				'identity',
				async () => {
					throw new Error('boom');
				},
				options,
			),
		).rejects.toBeDefined();
	});
});
