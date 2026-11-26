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
		expect(
			dockerSecretFlags({ NPM_SOFTISTX_READ_TOKEN: '', NPM_TOKEN: '' }),
		).toEqual([]);
	});
	test('falls back to NPM_TOKEN when the read token is unset or empty', () => {
		const flags = ['--secret', 'id=npm_token,env=NPM_TOKEN'];
		expect(dockerSecretFlags({ NPM_TOKEN: 'y' })).toEqual(flags);
		expect(
			dockerSecretFlags({ NPM_SOFTISTX_READ_TOKEN: '', NPM_TOKEN: 'y' }),
		).toEqual(flags);
	});
	test('the read token wins when both are set', () => {
		expect(
			dockerSecretFlags({ NPM_SOFTISTX_READ_TOKEN: 'x', NPM_TOKEN: 'y' }),
		).toEqual(['--secret', 'id=npm_token,env=NPM_SOFTISTX_READ_TOKEN']);
	});
});
