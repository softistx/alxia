import { describe, expect, test } from 'bun:test';
import { dockerSecretFlags } from './docker';

describe('dockerSecretFlags', () => {
	test('passes the read token as the npm_token BuildKit secret', () => {
		expect(dockerSecretFlags({ NPM_SOFTISTX_READ_TOKEN: 'x' })).toEqual([
			'--secret',
			'id=npm_token,env=NPM_SOFTISTX_READ_TOKEN',
		]);
	});
	test('passes nothing when the token is unset or empty', () => {
		expect(dockerSecretFlags({})).toEqual([]);
		expect(dockerSecretFlags({ NPM_SOFTISTX_READ_TOKEN: '' })).toEqual([]);
	});
});
