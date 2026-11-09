import { describe, expect, test } from 'bun:test';
import { classifyEnd } from './classify';

const status = (httpStatus: number, extra: object = {}) => ({
	httpStatus,
	...extra,
});

describe('classifyEnd', () => {
	test('a clean complete retries', () => {
		expect(classifyEnd()).toEqual({ kind: 'retry' });
	});

	test('a 401 stops, whatever its code', () => {
		expect(classifyEnd(status(401))).toEqual({ kind: 'stop' });
		expect(
			classifyEnd({
				status: 401,
				errors: [{ extensions: { code: 'realtime.session-ended' } }],
			}),
		).toEqual({ kind: 'stop' });
	});

	test('a refusal repeating cannot change stops', () => {
		for (const code of [400, 403, 404, 415, 418]) {
			expect(classifyEnd(status(code))).toEqual({ kind: 'stop' });
		}
	});

	test('a 429 retries after the retryAfter, from an error or the body', () => {
		expect(
			classifyEnd(
				status(429, { errors: [{ extensions: { retryAfter: 12 } }] }),
			),
		).toEqual({ kind: 'retry', afterMs: 12_000 });
		expect(classifyEnd(status(429, { body: { retryAfter: '3' } }))).toEqual({
			kind: 'retry',
			afterMs: 3000,
		});
	});

	test('a 429 without a usable retryAfter retries on the backoff alone', () => {
		expect(classifyEnd(status(429))).toEqual({
			kind: 'retry',
			afterMs: undefined,
		});
		expect(classifyEnd(status(429, { body: { retryAfter: 'soon' } }))).toEqual({
			kind: 'retry',
			afterMs: undefined,
		});
		expect(classifyEnd(status(429, { body: { retryAfter: -4 } }))).toEqual({
			kind: 'retry',
			afterMs: undefined,
		});
	});

	test('a 5xx, a network error and an in-stream session end retry', () => {
		expect(classifyEnd(status(502))).toEqual({ kind: 'retry' });
		expect(classifyEnd(new TypeError('network'))).toEqual({ kind: 'retry' });
		expect(
			classifyEnd({
				errors: [{ extensions: { code: 'realtime.session-ended' } }],
			}),
		).toEqual({ kind: 'retry' });
	});

	test('reads `status` when there is no `httpStatus`', () => {
		expect(classifyEnd({ status: 403 })).toEqual({ kind: 'stop' });
	});
});
