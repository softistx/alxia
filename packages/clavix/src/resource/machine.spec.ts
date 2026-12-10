import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import {
	AUD,
	client,
	issuerOf,
	key,
	now,
	ORIGIN,
} from '../../test/dpop-harness';
import { signWith } from '../../test/issuer';
import { memoryDpopReplayStore } from '../dpop';
import { clavixResource } from './resource';

const issuer = issuerOf('acme');

/** A client_credentials token: `sub` is the client id, as Clavix issues it. */
const machineToken = (claims: Record<string, unknown> = {}) =>
	signWith(key, {
		iss: issuer,
		aud: AUD,
		exp: now + 600,
		iat: now,
		sub: 'stock-sync',
		client_id: 'stock-sync',
		jti: crypto.randomUUID(),
		scope: 'integration:stock',
		cnf: { jkt: client.jkt },
		...claims,
	});

const userToken = (claims: Record<string, unknown> = {}) =>
	machineToken({
		sub: 'ada',
		client_id: 'web',
		scope: 'app:api',
		roles: ['admin'],
		...claims,
	});

const resourceOf = (scope?: string | readonly string[]) =>
	clavixResource<{ kind: string; scopes: readonly string[] }>({
		issuer,
		audience: AUD,
		origin: ORIGIN,
		tenant: 'acme',
		replay: memoryDpopReplayStore(),
		...(scope === undefined ? {} : { scope }),
		viewerOf: ({ kind, scopes }) => ({ kind, scopes }),
	});

const appOf = (resource: ReturnType<typeof resourceOf>) =>
	alxia()
		.use(resource.viewer)
		.get('/me', ({ viewer, reply }) => reply(200, { viewer }));

async function dpopCall(app: ReturnType<typeof appOf>, access: string) {
	const proof = await client.proof({
		method: 'GET',
		url: `${ORIGIN}/me`,
		token: access,
	});
	return app.request('/me', {
		headers: { authorization: `DPoP ${access}`, dpop: proof },
	});
}

describe('clavixResource() and machine tokens', () => {
	test('a DPoP-bound client_credentials token is verified like a user one, as a machine', async () => {
		const response = await dpopCall(appOf(resourceOf()), await machineToken());
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			viewer: { kind: 'machine', scopes: ['integration:stock'] },
		});
	});

	test('a person is a user', async () => {
		const response = await dpopCall(appOf(resourceOf()), await userToken());
		expect((await response.json()).viewer).toEqual({
			kind: 'user',
			scopes: ['app:api'],
		});
	});

	test('a machine token with a wrong proof key is refused like a user one', async () => {
		const access = await machineToken({ cnf: { jkt: 'another-key' } });
		const response = await dpopCall(appOf(resourceOf()), access);
		expect(response.status).toBe(401);
	});

	test('a list of scopes is any-of: a machine and a person both pass', async () => {
		const app = appOf(resourceOf(['app:api', 'integration:stock']));
		expect((await dpopCall(app, await machineToken())).status).toBe(200);
		expect((await dpopCall(app, await userToken())).status).toBe(200);
	});

	test('a token with none of the listed scopes is a 403 naming them all', async () => {
		const app = appOf(resourceOf(['app:api', 'integration:stock']));
		const response = await dpopCall(
			app,
			await machineToken({ scope: 'other' }),
		);
		expect(response.status).toBe(403);
		expect(response.headers.get('www-authenticate')).toBe(
			'DPoP error="insufficient_scope", scope="app:api integration:stock"',
		);
		expect(await response.json()).toMatchObject({
			reason: 'insufficient_scope',
			scope: 'app:api integration:stock',
		});
	});

	test('a string scope still needs that scope alone', async () => {
		const app = appOf(resourceOf('app:api'));
		expect((await dpopCall(app, await machineToken())).status).toBe(403);
		expect((await dpopCall(app, await userToken())).status).toBe(200);
	});

	test('streamViewer applies the same any-of rule', async () => {
		const resource = resourceOf(['app:api', 'integration:stock']);
		const bearer = async (access: string) =>
			new Request(`${ORIGIN}/graphql`, {
				headers: { authorization: `Bearer ${access}` },
			});
		const unbound = await machineToken({ cnf: undefined });
		expect(await resource.streamViewer(await bearer(unbound))).toEqual({
			kind: 'machine',
			scopes: ['integration:stock'],
		});
		const other = await machineToken({ cnf: undefined, scope: 'other' });
		expect(await resource.streamViewer(await bearer(other))).toBeNull();
	});

	test('an empty list, or a scope with a space, is refused at start-up', () => {
		expect(() => resourceOf([])).toThrow(TypeError);
		expect(() => resourceOf(['a', 'b c'])).toThrow(TypeError);
	});
});
