import { describe, expect, test } from 'bun:test';
import { npmHeaders } from './npm-auth';

describe('npmHeaders', () => {
	test('sends the token as a bearer when NPM_TOKEN is set', () => {
		expect(npmHeaders({ accept: 'x' }, { NPM_TOKEN: 't0k' })).toEqual({
			accept: 'x',
			authorization: 'Bearer t0k',
		});
	});

	test('falls back to NPM_SOFTISTX_READ_TOKEN, NPM_TOKEN first', () => {
		expect(npmHeaders({}, { NPM_SOFTISTX_READ_TOKEN: 'r3ad' })).toEqual({
			authorization: 'Bearer r3ad',
		});
		expect(
			npmHeaders({}, { NPM_TOKEN: 't0k', NPM_SOFTISTX_READ_TOKEN: 'r3ad' }),
		).toEqual({ authorization: 'Bearer t0k' });
	});

	test('sends no authorization without either token', () => {
		expect(npmHeaders({ accept: 'x' }, {})).toEqual({ accept: 'x' });
		expect(
			npmHeaders({}, { NPM_TOKEN: '', NPM_SOFTISTX_READ_TOKEN: '' }),
		).toEqual({});
	});
});
