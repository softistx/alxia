import { describe, expect, test } from 'bun:test';
import { refusal } from '../../test/errors/refusal';
import { asking, body, END, flowFor, thrown } from '../../test/session/flow';
import { attemptsLeftOf } from '../errors/api-error';
import type { SignInOwnFields } from './step-types';

const signedIn = { status: 'signedIn', token: 'new', expiresAt: END } as const;
const api = (status: number, message = 'Wrong password') =>
	refusal('auth.errors.wrong', message, { http: { status } });
const posting = (url: string, token?: string) =>
	asking(url, token, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: '{}',
	});
const step = { language: 'en', next: '/', extra: { method: 'code' } } as const;

describe('signInStep', () => {
	test('lands where the answer leads', async () => {
		const { flow, revoked } = flowFor();
		const response = await flow.signInStep(async () => signedIn, {
			...step,
			request: posting('/sign-in', 'old'),
			next: '/orders',
		});
		expect((response as Response).headers.get('location')).toBe('/orders');
		expect(revoked).toEqual(['old']);
	});

	test('an API refusal is the form message with the API’s status, plus the extra fields', async () => {
		const { flow } = flowFor();
		const result = body(
			await flow.signInStep(() => Promise.reject(api(401)), {
				...step,
				request: posting('/sign-in'),
			}),
		);
		expect(result.data).toEqual({
			method: 'code',
			formError: 'Wrong password',
		});
		expect(result.init.status).toBe(401);
	});

	test('refused returns a string: that is the message, with the same status', async () => {
		const { flow } = flowFor();
		const result = body(
			await flow.signInStep(() => Promise.reject(api(401)), {
				...step,
				request: posting('/sign-in'),
				refused: (error) => `locked (${error.code})`,
			}),
		);
		expect(result.data['formError']).toBe('locked (auth.errors.wrong)');
		expect(result.init.status).toBe(401);
	});

	describe('a throttled refusal', () => {
		const throttled = (extensions: Record<string, unknown>) =>
			refusal('CODE_INVALID', 'Wrong code', {
				http: { status: 400 },
				reason: 'throttled',
				...extensions,
			});
		const run = async (error: unknown) => {
			const { flow } = flowFor();
			return body(
				await flow.signInStep(() => Promise.reject(error), {
					...step,
					request: posting('/sign-in'),
					refused: (e) => flow.codeRefusal(e, 'en'),
				}),
			);
		};

		test('carries throttled and retryAfter beside the worded wait', async () => {
			const result = await run(throttled({ retryAfter: 600 }));
			expect(result.data).toEqual({
				method: 'code',
				formError: 'Too many tries, wait 10 min.',
				throttled: true,
				retryAfter: 600,
			});
		});

		test('without seconds, throttled alone', async () => {
			const result = await run(throttled({}));
			expect(result.data['throttled']).toBe(true);
			expect('retryAfter' in result.data).toBe(false);
		});

		test('a 429 without a reason still carries throttled and retryAfter', async () => {
			const result = await run(
				refusal('auth.errors.too-many-attempts', 'Too many tries', {
					http: { status: 429 },
					retryAfter: 30,
				}),
			);
			expect(result.init.status).toBe(429);
			expect(result.data['throttled']).toBe(true);
			expect(result.data['retryAfter']).toBe(30);
		});

		test('a plain refusal carries neither', async () => {
			const result = await run(api(401));
			expect('throttled' in result.data).toBe(false);
			expect('retryAfter' in result.data).toBe(false);
		});
	});

	test('refused returns a Response: that is the answer', async () => {
		const { flow } = flowFor();
		const gone = new Response(null, { status: 303 });
		const response = await flow.signInStep(() => Promise.reject(api(401)), {
			...step,
			request: posting('/sign-in'),
			refused: () => gone,
		});
		expect(response).toBe(gone);
	});

	test('refused returns nothing: the default message', async () => {
		const { flow } = flowFor();
		const result = body(
			await flow.signInStep(() => Promise.reject(api(429, 'Slow down')), {
				...step,
				request: posting('/sign-in'),
				refused: () => undefined,
			}),
		);
		expect(result.data['formError']).toBe('Slow down');
		expect(result.init.status).toBe(429);
	});

	test('an API it cannot reach is the unavailable word, with 503', async () => {
		const { flow } = flowFor();
		const result = body(
			await flow.signInStep(
				() => Promise.reject(new Response('down', { status: 503 })),
				{ ...step, request: posting('/sign-in') },
			),
		);
		expect(result.data).toEqual({
			method: 'code',
			formError: 'The service is unavailable.',
		});
		expect(result.init.status).toBe(503);
	});

	test('the app can word unavailable itself, and refused is not asked', async () => {
		const { flow } = flowFor({
			unavailable: (language) => `down (${language})`,
		});
		let asked = false;
		const result = body(
			await flow.signInStep(
				() => Promise.reject(new Response('down', { status: 503 })),
				{
					...step,
					request: posting('/sign-in'),
					refused: () => {
						asked = true;
						return undefined;
					},
				},
			),
		);
		expect(result.data['formError']).toBe('down (en)');
		expect(asked).toBe(false);
	});

	test('an answer that opens no session says unavailable too', async () => {
		const { flow } = flowFor();
		const result = body(
			await flow.signInStep(async () => ({ status: 'other' }), {
				...step,
				request: posting('/sign-in'),
			}),
		);
		expect(result.init.status).toBe(503);
	});

	test('a failure that is not the API’s is rethrown', async () => {
		const { flow } = flowFor();
		const error = new TypeError('bug');
		const caught = await thrown(() =>
			flow.signInStep(() => Promise.reject(error), {
				...step,
				request: posting('/sign-in'),
			}),
		);
		expect(caught).toBe(error);
	});
});

describe('signInStep, a refusal with fields of its own', () => {
	const wrong = refusal('CODE_INVALID', 'Wrong code', { attemptsLeft: 2 }, 400);
	const run = async (error: unknown) => {
		const { flow } = flowFor();
		return body(
			await flow.signInStep(() => Promise.reject(error), {
				...step,
				request: posting('/sign-in'),
				refused: (e) => ({
					message: flow.codeRefusal(e, 'en') ?? 'over',
					fields: { triesLeft: attemptsLeftOf(e) },
				}),
			}),
		);
	};

	test('the message and the fields reach the result', async () => {
		const result = await run(wrong);
		expect(result.data).toEqual({
			method: step.extra.method,
			triesLeft: 2,
			formError: 'Wrong code 2 left (en)',
		});
		expect(result.init.status).toBe(400);
	});

	test('a timed wait still adds throttled and retryAfter', async () => {
		const result = await run(
			refusal('CODE_INVALID', 'Wrong code', {
				http: { status: 429 },
				reason: 'throttled',
				retryAfter: 120,
			}),
		);
		expect(result.data).toMatchObject({
			formError: 'Too many tries, wait 2 min.',
			throttled: true,
			retryAfter: 120,
		});
	});

	test('the fields are typed on the answer, as optional', async () => {
		const { flow } = flowFor();
		const answer = await flow.signInStep(() => Promise.reject(wrong), {
			...step,
			request: posting('/sign-in'),
			refused: () => ({ message: 'no', fields: { wait: 30 } }),
		});
		if (answer instanceof Response) throw new Error('expected the form');
		const wait: number | undefined = answer.data.wait;
		const method: 'code' = answer.data.method;
		expect([wait, method]).toEqual([30, 'code']);
	});

	test('fields cannot name a key of the flow or of extra', () => {
		const { flow } = flowFor();
		const refusing = <F extends SignInOwnFields<typeof step.extra>>(
			fields: F,
		) => ({
			...step,
			request: posting('/sign-in'),
			refused: () => ({ message: 'no', fields }),
		});
		const run = () => Promise.reject(wrong);
		// Type assertions only: never called.
		const _ = () => {
			void flow.signInStep(run, {
				...refusing({}),
				// @ts-expect-error `method` is a key of `extra`
				refused: () => ({ message: 'no', fields: { method: 'recovery' } }),
			});
			void flow.signInStep(run, {
				...refusing({}),
				// @ts-expect-error `formError` is the flow's
				refused: () => ({ message: 'no', fields: { formError: 'mine' } }),
			});
			void flow.signInStep(run, {
				...refusing({}),
				// @ts-expect-error `throttled` is the flow's
				refused: () => ({ message: 'no', fields: { throttled: false } }),
			});
			void flow.signInStep(run, {
				...refusing({}),
				// @ts-expect-error `retryAfter` is the flow's
				refused: () => ({ message: 'no', fields: { retryAfter: 'soon' } }),
			});
			const either = {} as { kind: 'a'; x: number } | { kind: 'b' };
			void flow.signInStep(run, {
				...refusing({}),
				extra: either,
				// @ts-expect-error `x` is a key of one member of `extra`
				refused: () => ({ message: 'no', fields: { x: 'str' } }),
			});
		};
		expect(_).toBeFunction();
	});

	test('two refusals with different fields share one shape', async () => {
		const { flow } = flowFor();
		const answer = await flow.signInStep(() => Promise.reject(wrong), {
			...step,
			request: posting('/sign-in'),
			refused: (e) => {
				const fields: { triesLeft?: number; wait?: number } = {};
				if (e.code === 'CODE_INVALID') fields.triesLeft = 2;
				else fields.wait = 30;
				return { message: 'no', fields };
			},
		});
		if (answer instanceof Response) throw new Error('expected the form');
		expect(answer.data.triesLeft).toBe(2);
		expect(answer.data.wait).toBeUndefined();
	});
});

describe('signInStep and a cross-site post', () => {
	test('a form post (the only kind another site can send) signs nobody in and revokes nothing', async () => {
		const { flow, revoked } = flowFor();
		let ran = false;
		const forged = asking('/sign-in', 'victim', {
			method: 'POST',
			headers: {
				'content-type': 'application/x-www-form-urlencoded',
				origin: 'http://evil.test',
			},
			body: 'a=1',
		});
		const caught = (await thrown(() =>
			flow.signInStep(
				async () => {
					ran = true;
					return signedIn;
				},
				{ ...step, request: forged },
			),
		)) as Response;
		expect(caught).toBeInstanceOf(Response);
		expect(caught.headers.getSetCookie()).toEqual([]);
		expect(ran).toBe(false);
		expect(revoked).toEqual([]);
	});

	test('the JSON body is left unread for the caller', async () => {
		const { flow } = flowFor();
		const request = asking('/sign-in', undefined, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: '{"a":1}',
		});
		await flow.signInStep(async () => signedIn, { ...step, request });
		expect(request.bodyUsed).toBe(false);
	});
});

describe('the types refuse', () => {
	test('what the flow cannot take', () => {
		const { flow } = flowFor();
		const request = asking('/sign-in');
		const lands = () => {
			// @ts-expect-error 'other' opens no session: it cannot be in revokeOn
			void flow.landReplacing(signedIn, '/', { request, revokeOn: ['other'] });
			// @ts-expect-error a signed-in answer carries its token
			flow.landing({ status: 'signedIn', expiresAt: END }, '/');
			void flow.signInStep(async () => signedIn, {
				...step,
				request,
				// @ts-expect-error refused answers a Response, a string or nothing
				refused: () => 42,
			});
		};
		expect(lands).toBeInstanceOf(Function);
	});
});

describe('codeRefusal', () => {
	const wrong = (extensions: Record<string, unknown> = {}) =>
		refusal('CODE_INVALID', 'Wrong code', extensions);

	test('a wrong code says the tries left', () => {
		const { flow } = flowFor();
		expect(flow.codeRefusal(wrong({ attemptsLeft: 3 }), 'en')).toBe(
			'Wrong code 3 left (en)',
		);
	});

	test('with none left the challenge is over: undefined', () => {
		const { flow } = flowFor();
		expect(flow.codeRefusal(wrong({ attemptsLeft: 0 }), 'en')).toBeUndefined();
	});

	test('with none left and whenNone, the message says it instead', () => {
		const { flow } = flowFor();
		expect(flow.codeRefusal(wrong({ attemptsLeft: 0 }), 'en', 'Wait.')).toBe(
			'Wrong code Wait.',
		);
	});

	test('an API that counts no tries gives the message alone', () => {
		const { flow } = flowFor();
		expect(flow.codeRefusal(wrong(), 'en')).toBe('Wrong code');
		expect(flow.codeRefusal(wrong(), 'en', 'Wait.')).toBe('Wrong code');
	});

	test('a challenge gone is over: undefined', () => {
		const { flow } = flowFor();
		for (const code of ['TOKEN_UNKNOWN', 'TOKEN_SPENT', 'TOKEN_EXPIRED']) {
			expect(flow.codeRefusal(refusal(code, 'Gone'), 'en')).toBeUndefined();
		}
	});

	test('any other refusal is worded as it is', () => {
		const { flow } = flowFor();
		const throttled = refusal('MAIL_THROTTLED', 'Slow down');
		expect(flow.codeRefusal(throttled, 'en')).toBe('Slow down');
		expect(flow.codeRefusal(refusal(undefined, 'Odd'), 'en')).toBe('Odd');
	});

	describe('a throttled refusal', () => {
		const throttled = (extensions: Record<string, unknown> = {}) =>
			refusal('auth.errors.invalid-code', 'Invalid code', {
				reason: 'throttled',
				...extensions,
			});

		test('says the wait, rounded up to minutes', () => {
			const { flow } = flowFor();
			expect(flow.codeRefusal(throttled({ retryAfter: 840 }), 'en')).toBe(
				'Too many tries, wait 14 min.',
			);
			expect(flow.codeRefusal(throttled({ retryAfter: 61 }), 'en')).toBe(
				'Too many tries, wait 2 min.',
			);
			expect(flow.codeRefusal(throttled({ retryAfter: 5 }), 'en')).toBe(
				'Too many tries, wait 1 min.',
			);
		});

		test('a wait of 0 or 60 seconds is one minute', () => {
			const { flow } = flowFor();
			for (const retryAfter of [0, 60]) {
				expect(flow.codeRefusal(throttled({ retryAfter }), 'en')).toBe(
					'Too many tries, wait 1 min.',
				);
			}
		});

		test('fr-CA is French and fry is English', () => {
			const { flow } = flowFor();
			expect(
				flow.codeRefusal(throttled({ retryAfter: 840 }), 'fr-CA' as never),
			).toBe("Trop d'essais, réessayez dans 14 min.");
			expect(
				flow.codeRefusal(throttled({ retryAfter: 840 }), 'fry' as never),
			).toBe('Too many tries, wait 14 min.');
		});

		test('is worded in French by default', () => {
			const { flow } = flowFor();
			expect(flow.codeRefusal(throttled({ retryAfter: 840 }), 'fr')).toBe(
				"Trop d'essais, réessayez dans 14 min.",
			);
		});

		test('says to try again later when retryAfter is missing', () => {
			const { flow } = flowFor();
			expect(flow.codeRefusal(throttled(), 'en')).toBe('Try again later.');
			expect(flow.codeRefusal(throttled(), 'fr')).toBe('Réessayez plus tard.');
		});

		test('wins over the tries left and whenNone', () => {
			const { flow } = flowFor();
			const error = throttled({ retryAfter: 120, attemptsLeft: 0 });
			expect(flow.codeRefusal(error, 'en', 'Wait.')).toBe(
				'Too many tries, wait 2 min.',
			);
		});

		test('reads reason and retryAfter from params too', () => {
			const { flow } = flowFor();
			const error = refusal('auth.errors.invalid-code', 'Invalid code', {
				params: { reason: 'throttled', retryAfter: 300 },
			});
			expect(flow.codeRefusal(error, 'en')).toBe('Too many tries, wait 5 min.');
		});

		test('the app’s throttled wording replaces the default', () => {
			const { flow } = flowFor({
				throttled: (minutes, language) => `${minutes ?? '?'} min (${language})`,
			});
			expect(flow.codeRefusal(throttled({ retryAfter: 840 }), 'en')).toBe(
				'14 min (en)',
			);
			expect(flow.codeRefusal(throttled(), 'fr')).toBe('? min (fr)');
		});
	});

	test('the app’s own codes replace the defaults', () => {
		const { flow } = flowFor({
			codes: {
				invalidCode: 'auth.errors.invalid-code',
				challengeOver: ['auth.errors.invalid-token'],
			},
		});
		const invalid = refusal('auth.errors.invalid-code', 'Nope', {
			attemptsLeft: 2,
		});
		expect(flow.codeRefusal(invalid, 'fr')).toBe('Nope 2 left (fr)');
		const gone = refusal('auth.errors.invalid-token', 'Gone');
		expect(flow.codeRefusal(gone, 'en')).toBeUndefined();
		expect(flow.codeRefusal(wrong(), 'en')).toBe('Wrong code');
	});
});
