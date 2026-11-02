import { describe, expect, test } from 'bun:test';
import { isRouteErrorResponse } from 'react-router';
import { apiCallFailure } from './call-failure';
import {
	isProblemErrorLike,
	ProblemError,
	problemError,
} from './problem-error';
import { routeError } from './route-error';

const conflict = {
	status: 409,
	data: { type: 'about:blank', title: 'Conflict', detail: 'item exists' },
};

describe('problemError', () => {
	test('builds a typed error from an RFC 9457 reply', () => {
		const error = problemError(conflict);
		expect(error).toBeInstanceOf(ProblemError);
		expect(error).toBeInstanceOf(Error);
		expect(error).toMatchObject({
			name: 'ProblemError',
			status: 409,
			title: 'Conflict',
			detail: 'item exists',
			type: 'about:blank',
			message: 'item exists',
		});
	});

	test('falls back to `Error <status>` on a body that is not a problem', () => {
		for (const data of [undefined, null, 'oops', 42, {}, { title: 3 }]) {
			const error = problemError({ status: 502, data });
			expect(error.title).toBe('Error 502');
			expect(error.message).toBe('Error 502');
			expect(error.detail).toBeUndefined();
			expect(error.status).toBe(502);
		}
	});

	test('keeps the title as the message when there is no detail', () => {
		expect(problemError({ status: 404, data: { title: 'Gone' } }).message).toBe(
			'Gone',
		);
	});

	test('carries the request id when given one', () => {
		expect(problemError(conflict, { requestId: 'req-1' }).requestId).toBe(
			'req-1',
		);
	});
});

describe('isProblemErrorLike', () => {
	test('tells it by name and status, across copies', () => {
		expect(isProblemErrorLike(problemError(conflict))).toBe(true);
		const copy = Object.assign(new Error('x'), {
			name: 'ProblemError',
			status: 400,
		});
		expect(isProblemErrorLike(copy)).toBe(true);
		expect(isProblemErrorLike(new Error('x'))).toBe(false);
	});
});

describe('routeError with a problem', () => {
	test('a routed status becomes a route error with the problem words', () => {
		const result = routeError(
			problemError({ status: 404, data: conflict.data }),
		);
		expect(isRouteErrorResponse(result)).toBe(false);
		expect(result).toMatchObject({
			type: 'DataWithResponseInit',
			init: { status: 404 },
			data: { message: 'item exists' },
		});
	});

	test('carries the request id; an unrouted status passes through or keeps only the id', () => {
		expect(
			routeError(problemError({ status: 503, data: {} }, { requestId: 'r' })),
		).toMatchObject({ data: { requestId: 'r' }, init: { status: 503 } });
		const plain = problemError(conflict);
		expect(routeError(plain)).toBe(plain);
		expect(
			routeError(problemError(conflict, { requestId: 'r' })),
		).toMatchObject({ data: { requestId: 'r' }, init: { status: 500 } });
	});
});

describe('apiCallFailure with a problem', () => {
	const log = { warn: () => {}, error: () => {} };

	test('returns the same error, with the request id set, and logs it', () => {
		const lines: string[] = [];
		const error = problemError(conflict);
		const result = apiCallFailure(error, {
			api: 'rest',
			operation: 'createItem',
			requestId: 'req-9',
			log: { ...log, warn: (line: string) => lines.push(line) },
		});
		expect(result).toBe(error);
		expect(error.requestId).toBe('req-9');
		expect(lines[0]).toBe('rest: createItem (request req-9) answered 409');
	});

	test('logs a 5xx as an error', () => {
		const lines: string[] = [];
		apiCallFailure(problemError({ status: 500, data: {} }), {
			api: 'rest',
			log: { ...log, error: (line: string) => lines.push(line) },
		});
		expect(lines).toHaveLength(1);
	});
});
