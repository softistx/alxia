import { describe, expect, test } from 'bun:test';
import { principalSchema } from './principal';

const validate = (
	claims: Record<string, unknown>,
	tenantOf: (issuer: string) => string | undefined = () => 'acme',
) => principalSchema(tenantOf)['~standard'].validate(claims);
const ok = { iss: 'https://acme.test', sub: 'ada', client_id: 'web' };
const paths = (result: unknown) =>
	((result as { issues?: { path: string[] }[] }).issues ?? []).map(
		(i) => i.path[0],
	);

describe('principalSchema', () => {
	test('maps a complete claim set', async () => {
		expect(await validate({ ...ok, scope: 'a b' })).toMatchObject({
			value: { subject: 'ada', tenant: 'acme', scopes: ['a', 'b'], roles: [] },
		});
	});

	test('refuses a missing sub, iss or client_id', async () => {
		expect(paths(await validate({}))).toEqual(['iss', 'sub', 'client_id']);
	});

	test('refuses a non-string scope and bad roles', async () => {
		expect(paths(await validate({ ...ok, scope: 5, roles: [1] }))).toEqual([
			'scope',
			'roles',
		]);
	});

	test('refuses an issuer without a tenant', async () => {
		expect(paths(await validate(ok, () => undefined))).toEqual(['iss']);
	});

	test('a token whose sub is its client_id is a machine, any other a user', async () => {
		expect(await validate({ ...ok, sub: 'web' })).toMatchObject({
			value: { kind: 'machine' },
		});
		expect(await validate(ok)).toMatchObject({ value: { kind: 'user' } });
	});
});
