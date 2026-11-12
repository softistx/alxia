import { describe, expect, test } from 'bun:test';
import { data } from 'react-router';
import { isRouteRefusal, routeRefusalStatus } from './route-refusal';

describe('isRouteRefusal', () => {
	test('recognises a data() value with a status, 401 and others', () => {
		for (const status of [400, 401, 403, 500]) {
			const value: unknown = data('no', { status });
			expect(isRouteRefusal(value)).toBe(true);
			expect(routeRefusalStatus(value)).toBe(status);
		}
	});

	test('recognises a thrown Response', () => {
		const value: unknown = new Response('no', { status: 401 });
		expect(isRouteRefusal(value)).toBe(true);
		expect(routeRefusalStatus(value)).toBe(401);
	});

	test('narrows so the status is readable with no cast', () => {
		const value: unknown = data({ a: 1 }, { status: 401 });
		if (isRouteRefusal(value) && !(value instanceof Response)) {
			expect(value.init.status).toBe(401);
			expect(value.data).toEqual({ a: 1 });
		} else throw new Error('not narrowed');
	});

	test('rejects a data() without a status, plain errors and non-objects', () => {
		for (const value of [
			data('ok'),
			new Error('x'),
			{ type: 'DataWithResponseInit' },
			{ init: { status: 401 } },
			null,
			undefined,
			'401',
			401,
		]) {
			expect(isRouteRefusal(value)).toBe(false);
			expect(routeRefusalStatus(value)).toBeUndefined();
		}
	});
});
