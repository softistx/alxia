import { describe, expect, expectTypeOf, test } from 'bun:test';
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
import {
	type DpopReplayStore,
	hmacDpopNonce,
	memoryDpopReplayStore,
} from '../dpop';
import type { ClavixPrincipal } from '../principal';
import { clavixResource } from './resource';
import type { ClavixResourceOptions, ClavixSubject, ViewerOf } from './types';

interface Viewer {
	readonly id: string;
	readonly tenant: string;
}

const issuer = issuerOf('acme');

const token = (claims: Record<string, unknown> = {}, jkt = client.jkt) =>
	signWith(key, {
		iss: issuer,
		aud: AUD,
		exp: now + 600,
		iat: now,
		sub: 'ada',
		client_id: 'web',
		jti: crypto.randomUUID(),
		scope: 'api',
		cnf: { jkt },
		...claims,
	});

const resourceOf = (extra: Partial<ClavixResourceOptions<Viewer>> = {}) =>
	clavixResource<Viewer>({
		issuer,
		audience: AUD,
		origin: ORIGIN,
		tenant: 'acme',
		replay: memoryDpopReplayStore(),
		viewerOf: (principal) => ({
			id: principal.subject,
			tenant: principal.tenant,
		}),
		...extra,
	});

let guarded: Request | undefined;

const appOf = (resource: ReturnType<typeof resourceOf>) =>
	alxia()
		.use(resource.viewer)
		.get('/me', ({ viewer, reply }) => reply(200, { viewer }))
		.get('/graphql', ({ viewer, reply, request }) => {
			guarded = request;
			return reply(200, { viewer });
		})
		.get('/boom', () => {
			throw new Error('a route failed');
		})
		.get('/health', ({ viewer, reply }) => reply(200, { viewer }));

async function dpopCall(
	app: ReturnType<typeof appOf>,
	options: { token?: string; path?: string; proof?: string } = {},
) {
	const access = options.token ?? (await token());
	const path = options.path ?? '/me';
	const proof =
		options.proof ??
		(await client.proof({
			method: 'GET',
			url: `${ORIGIN}${path}`,
			token: access,
		}));
	return app.request(path, {
		headers: { authorization: `DPoP ${access}`, dpop: proof },
	});
}

describe('clavixResource().viewer', () => {
	test('a request without Authorization is anonymous', async () => {
		const response = await appOf(resourceOf()).request('/me');
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ viewer: null });
	});

	test('a valid DPoP token gives the viewer the app maps', async () => {
		const response = await dpopCall(appOf(resourceOf()));
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			viewer: { id: 'ada', tenant: 'acme' },
		});
	});

	test('a replayed proof is a 401', async () => {
		const app = appOf(resourceOf());
		const access = await token();
		const proof = await client.proof({
			method: 'GET',
			url: `${ORIGIN}/me`,
			token: access,
		});
		expect((await dpopCall(app, { token: access, proof })).status).toBe(200);
		const again = await dpopCall(app, { token: access, proof });
		expect(again.status).toBe(401);
		expect(await again.json()).toEqual({
			error: 'unauthorized',
			reason: 'dpop_proof_replay',
		});
		expect(again.headers.get('www-authenticate')).toContain(
			'invalid_dpop_proof',
		);
	});

	test('a bound token sent as Bearer is a 401', async () => {
		const response = await appOf(resourceOf()).request('/me', {
			headers: { authorization: `Bearer ${await token()}` },
		});
		expect(response.status).toBe(401);
		expect((await response.json()).reason).toBe('dpop_required');
	});

	test('the scope is required when set: 403', async () => {
		const app = appOf(resourceOf({ scope: 'orders:read' }));
		const response = await dpopCall(app);
		expect(response.status).toBe(403);
		expect(await response.json()).toMatchObject({
			error: 'forbidden',
			reason: 'insufficient_scope',
		});
		const allowed = await dpopCall(app, {
			token: await token({ scope: 'orders:read' }),
		});
		expect(allowed.status).toBe(200);
	});

	test('an inactive account is a 401 with no challenge', async () => {
		const app = appOf(resourceOf({ viewerOf: () => null }));
		const response = await dpopCall(app);
		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({
			error: 'unauthorized',
			reason: 'inactive',
		});
		expect(response.headers.get('www-authenticate')).toBeNull();
	});

	test('the viewer mapping failing is a 503, never a 401', async () => {
		const seen: unknown[] = [];
		const app = appOf(
			resourceOf({
				viewerOf: () => {
					throw new Error('db down');
				},
				onError: (error) => seen.push(error),
			}),
		);
		const response = await dpopCall(app);
		expect(response.status).toBe(503);
		expect(await response.json()).toEqual({
			error: 'unavailable',
			reason: 'unavailable',
		});
		expect(seen).toHaveLength(1);
	});

	test('the replay store failing is a 503', async () => {
		const down: DpopReplayStore = {
			claim: async () => {
				throw new Error('redis down');
			},
		};
		const response = await dpopCall(appOf(resourceOf({ replay: down })));
		expect(response.status).toBe(503);
	});

	test('an unreachable issuer is a 503, not a 401', async () => {
		const dead = 'http://127.0.0.1:1/acme';
		const access = await signWith(key, {
			iss: dead,
			aud: AUD,
			exp: now + 600,
			iat: now,
			sub: 'ada',
			client_id: 'web',
			jti: crypto.randomUUID(),
			cnf: { jkt: client.jkt },
		});
		const app = appOf(resourceOf({ issuer: dead, tenant: 'acme' }));
		const response = await dpopCall(app, { token: access });
		expect(response.status).toBe(503);
		expect(await response.json()).toEqual({
			error: 'unavailable',
			reason: 'keys_unavailable',
		});
	});

	test('what fails after the guard is not taken for an outage', async () => {
		const response = await dpopCall(appOf(resourceOf()), { path: '/boom' });
		expect(response.status).toBe(500);
	});

	test('a route that carries no viewer reads no Authorization', async () => {
		const app = appOf(
			resourceOf({ carries: (request) => !request.url.endsWith('/health') }),
		);
		const response = await app.request('/health', {
			headers: { authorization: 'DPoP not-a-token' },
		});
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ viewer: null });
	});

	test('body puts the refusals in the API own shape, headers kept', async () => {
		const app = appOf(
			resourceOf({
				scope: 'orders:read',
				body: ({ status, reason }) => ({ errors: [{ status, reason }] }),
			}),
		);
		const missing = await app.request('/me', {
			headers: { authorization: 'DPoP nope' },
		});
		expect(missing.status).toBe(401);
		expect((await missing.json()).errors[0].status).toBe(401);
		expect(missing.headers.get('www-authenticate')).toContain('DPoP');
		const scope = await dpopCall(app);
		expect(scope.status).toBe(403);
		expect(await scope.json()).toEqual({
			errors: [{ status: 403, reason: 'insufficient_scope' }],
		});
	});

	test('errors: problem keeps alxia format for the refusals it makes', async () => {
		const resource = resourceOf({ viewerOf: () => null });
		const app = alxia({ errors: 'problem' })
			.use(resource.viewer)
			.get('/me', ({ reply }) => reply(200, {}));
		const access = await token();
		const response = await app.request('/me', {
			headers: {
				authorization: `DPoP ${access}`,
				dpop: await client.proof({
					method: 'GET',
					url: `${ORIGIN}/me`,
					token: access,
				}),
			},
		});
		expect(response.status).toBe(401);
		expect(response.headers.get('content-type')).toContain('problem+json');
		expect(await response.json()).toMatchObject({ reason: 'inactive' });
		expect(response.headers.get('cache-control')).toBe('no-store');
	});

	test('errors: problem with body gives every refusal the app shape', async () => {
		const resource = resourceOf({
			scope: 'orders:read',
			body: ({ status, reason }) => ({ errors: [{ status, reason }] }),
		});
		const app = alxia({ errors: 'problem' })
			.use(resource.viewer)
			.get('/me', ({ reply }) => reply(200, {}));
		const refused = await app.request('/me', {
			headers: { authorization: 'DPoP nope' },
		});
		expect(refused.status).toBe(401);
		expect(refused.headers.get('content-type')).not.toContain('problem+json');
		expect((await refused.json()).errors[0].status).toBe(401);
		expect(refused.headers.get('www-authenticate')).toContain('DPoP');
	});

	test('errors: problem with body keeps the guard reason in the body', async () => {
		const nonce = hmacDpopNonce({ secret: 'a-secret-of-16-chars-or-more' });
		const resource = resourceOf({
			nonce,
			body: ({ status, reason }) => ({ status, reason }),
		});
		const app = alxia({ errors: 'problem' })
			.use(resource.viewer)
			.get('/me', ({ reply }) => reply(200, {}));
		const access = await token();
		const response = await app.request('/me', {
			headers: {
				authorization: `DPoP ${access}`,
				dpop: await client.proof({
					method: 'GET',
					url: `${ORIGIN}/me`,
					token: access,
				}),
			},
		});
		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({
			status: 401,
			reason: 'dpop_nonce',
		});
		expect(response.headers.get('dpop-nonce')).toBeTruthy();
	});

	test('the 403 carries the scope challenge, DPoP or Bearer', async () => {
		const app = appOf(resourceOf({ scope: 'orders:read' }));
		const response = await dpopCall(app);
		expect(response.status).toBe(403);
		expect(response.headers.get('www-authenticate')).toBe(
			'DPoP error="insufficient_scope", scope="orders:read"',
		);
		expect(response.headers.get('cache-control')).toBe('no-store');
	});

	test('a scope with a space is refused at start-up', () => {
		expect(() => resourceOf({ scope: 'a b' })).toThrow(TypeError);
	});

	test('a DPoP-Nonce survives, with and without body', async () => {
		const nonce = hmacDpopNonce({ secret: 'a-secret-of-16-chars-or-more' });
		for (const body of [
			undefined,
			({ status }: { status: number }) => ({ status }),
		]) {
			const app = appOf(
				resourceOf({
					nonce,
					...(body === undefined ? {} : { body: body as never }),
				}),
			);
			const response = await dpopCall(app);
			expect(response.status).toBe(401);
			expect(response.headers.get('dpop-nonce')).toBeTruthy();
			expect(response.headers.get('www-authenticate')).toContain(
				'use_dpop_nonce',
			);
		}
	});
});

describe('clavixResource().streamViewer throws', () => {
	test('a viewerOf that throws propagates', async () => {
		const access = await token({ cnf: undefined });
		const resource = resourceOf({
			viewerOf: () => {
				throw new Error('store down');
			},
		});
		await expect(
			resource.streamViewer(
				new Request(`${ORIGIN}/graphql`, {
					headers: { authorization: `Bearer ${access}` },
				}),
			),
		).rejects.toThrow('store down');
	});
});

describe('clavixResource().streamViewer', () => {
	const request = (access?: string, proof?: string, scheme = 'DPoP') =>
		new Request(`${ORIGIN}/graphql`, {
			headers: {
				...(access === undefined
					? {}
					: { authorization: `${scheme} ${access}` }),
				...(proof === undefined ? {} : { dpop: proof }),
			},
		});
	const proofFor = (access: string) =>
		client.proof({ method: 'GET', url: `${ORIGIN}/graphql`, token: access });

	test('re-checks the token alone: the proof the HTTP guard spent is never read again', async () => {
		const resource = resourceOf();
		const app = appOf(resource);
		const access = await token();
		const proof = await proofFor(access);
		// the HTTP guard spends the proof's jti ...
		const http = await app.request('/graphql', {
			headers: { authorization: `DPoP ${access}`, dpop: proof },
		});
		expect(http.status).toBe(200);
		// ... and the stream of that same Request object still has its viewer,
		// once or many times (a resubscribe)
		const same = guarded as Request;
		expect(same).toBeDefined();
		expect(await resource.streamViewer(same)).toEqual({
			id: 'ada',
			tenant: 'acme',
		});
		expect(await resource.streamViewer(same)).toEqual({
			id: 'ada',
			tenant: 'acme',
		});
	});

	test('a bound token on a request the guard never saw is null', async () => {
		const resource = resourceOf();
		const access = await token();
		// a route the guard did not carry, a socket declared before it, a
		// handler outside the chain: a fresh request, with or without a proof
		expect(await resource.streamViewer(request(access))).toBeNull();
		expect(
			await resource.streamViewer(request(access, await proofFor(access))),
		).toBeNull();
		// an unbound token needs no proof, so it is unaffected
		const bearer = await token({ cnf: undefined });
		expect(
			await resource.streamViewer(request(bearer, undefined, 'Bearer')),
		).toEqual({ id: 'ada', tenant: 'acme' });
	});

	test('a copy of the guarded request is not the proven object', async () => {
		const resource = resourceOf();
		const app = appOf(resource);
		const access = await token();
		const http = await app.request('/graphql', {
			headers: {
				authorization: `DPoP ${access}`,
				dpop: await proofFor(access),
			},
		});
		expect(http.status).toBe(200);
		const original = guarded as Request;
		expect(await resource.streamViewer(original)).not.toBeNull();
		expect(
			await resource.streamViewer(new Request(original, { method: 'GET' })),
		).toBeNull();
	});

	test('null for an unreachable issuer', async () => {
		const dead = 'http://127.0.0.1:1/acme';
		const access = await signWith(key, {
			iss: dead,
			aud: AUD,
			exp: now + 600,
			iat: now,
			sub: 'ada',
			client_id: 'web',
			jti: crypto.randomUUID(),
			scope: 'api',
		});
		const resource = resourceOf({ issuer: dead, tenant: 'acme' });
		expect(
			await resource.streamViewer(request(access, undefined, 'Bearer')),
		).toBeNull();
	});

	test('a bound token still needs the DPoP scheme', async () => {
		const resource = resourceOf();
		const access = await token();
		expect(
			await resource.streamViewer(request(access, undefined, 'Bearer')),
		).toBeNull();
	});

	test('an expired token is null', async () => {
		const access = await token({
			exp: now - 600,
			iat: now - 1200,
			cnf: undefined,
		});
		expect(
			await resourceOf().streamViewer(request(access, undefined, 'Bearer')),
		).toBeNull();
	});

	test('null without a token, for a refused token, a missing scope or an inactive account', async () => {
		expect(await resourceOf().streamViewer(request())).toBeNull();
		expect(await resourceOf().streamViewer(request('nope'))).toBeNull();
		const signed = async () =>
			request(await token({ cnf: undefined }), undefined, 'Bearer');
		expect(
			await resourceOf({ scope: 'orders:read' }).streamViewer(await signed()),
		).toBeNull();
		expect(
			await resourceOf({ viewerOf: () => null }).streamViewer(await signed()),
		).toBeNull();
	});

	test('an unbound token goes by the Bearer scheme alone', async () => {
		const access = await token({ cnf: undefined });
		const resource = resourceOf();
		expect(
			await resource.streamViewer(request(access, undefined, 'Bearer')),
		).toEqual({ id: 'ada', tenant: 'acme' });
		expect(await resource.streamViewer(request(access))).toBeNull();
	});
});

describe('clavixResource().ready', () => {
	test('is true once the issuer keys are loaded', async () => {
		const resource = resourceOf();
		for (let i = 0; i < 50 && !(await resource.ready()); i++) {
			await Bun.sleep(20);
		}
		expect(await resource.ready()).toBe(true);
	});

	test('is false, without throwing, for an unreachable issuer', async () => {
		const resource = resourceOf({ issuer: 'http://127.0.0.1:1/acme' });
		expect(await resource.ready()).toBe(false);
	});
});

describe('ViewerOf typing', () => {
	test('a viewerOf typed on ClavixSubject serves both paths, without a cast', async () => {
		const viewerOf = (principal: ClavixSubject) => ({
			id: `${principal.issuer}|${principal.subject}`,
		});
		const resource = clavixResource({
			issuer,
			audience: AUD,
			origin: ORIGIN,
			tenant: 'acme',
			replay: memoryDpopReplayStore(),
			viewerOf,
		});
		expectTypeOf(viewerOf).toExtend<ViewerOf<{ id: string }>>();
		// The principal itself is assignable to the narrow type.
		expectTypeOf<ClavixPrincipal>().toExtend<ClavixSubject>();
		expect(typeof resource.streamViewer).toBe('function');
	});

	test('a viewerOf typed on the full ClavixPrincipal compiles', () => {
		const viewerOf = (principal: ClavixPrincipal) => ({ id: principal.tenant });
		expectTypeOf(viewerOf).toExtend<ViewerOf<{ id: string }>>();
	});
});
