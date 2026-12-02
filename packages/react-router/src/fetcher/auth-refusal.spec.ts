import { describe, expect, test } from 'bun:test';
import { authRefusal } from './auth-refusal';

describe('authRefusal', () => {
	test('answers nothing for a sent answer', () => {
		expect(authRefusal({ sent: true }, ['email'])).toBeUndefined();
	});

	test('carries the form message and the listed fields', () => {
		const refusal = authRefusal(
			{
				formError: 'Wrong password',
				fieldErrors: { email: 'Invalid', password: 'Too short', other: 'x' },
			},
			['email', 'password'],
		);
		expect(refusal).toEqual({
			form: 'Wrong password',
			email: 'Invalid',
			password: 'Too short',
		});
	});

	test('leaves the form message out of a timed refusal: the forms word the wait', () => {
		const refusal = authRefusal(
			{
				formError: 'Too many tries',
				retryAfter: 30,
				fieldErrors: { email: 'Invalid' },
			},
			['email'],
		);
		expect(refusal).toEqual({ retryAfter: 30, email: 'Invalid' });
		expect(refusal && 'form' in refusal).toBe(false);
	});

	test('leaves out the fields it was not asked for', () => {
		const refusal = authRefusal({ fieldErrors: { other: 'x' } }, ['email']);
		expect(refusal?.['email']).toBeUndefined();
		expect(refusal && 'other' in refusal).toBe(false);
	});

	test('an answer with no message is an empty refusal, not a success', () => {
		expect(authRefusal({}, ['email'])).toEqual({
			form: undefined,
			retryAfter: undefined,
			email: undefined,
		});
	});

	test('types the listed fields', () => {
		const refusal = authRefusal({ fieldErrors: { email: 'x' } }, ['email']);
		const email: string | undefined = refusal?.email;
		expect(email).toBe('x');
	});
});
