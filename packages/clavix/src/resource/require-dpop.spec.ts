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
const ALGS = 'algs="ES256 EdDSA"';

const token = (claims: Record<string, unknown> = {}) =>
	signWith(key, {
		iss: issuer,
		aud: AUD,
		exp: now + 600,
		iat: now,
		sub: 'ada',
		client_id: 'web',
		jti: crypto.randomUUID(),
		cnf: { jkt: client.jkt },
		...claims,
	});

let mapped = 0;
let guarded: Request | undefined;

const setUp = (requireDpop = true) => {
	mapped = 0;
	const resource = clavixResource({
		issuer,
		audience: AUD,
		origin: ORIGIN,
		tenant: 'acme',
		replay: memoryDpopReplayStore(),
		requireDpop,
		viewerOf: (principal) => {
			mapped++;
			return { id: principal.subject };
		},
	});
	const app = alxia()
		.use(resource.viewer)
		.get('/me', ({ viewer, reply, request }) => {
			guarded = request;
			return reply(200, { viewer });
		});
	return { resource, app };
};

const refused = async (
	authorization: string,
	reason: string,
	challenge: string,
) => {
	const { app } = setUp();
	const response = await app.request('/me', { headers: { authorization } });
	expect(response.status).toBe(401);
	expect(await response.json()).toEqual({ error: 'unauthorized', reason });
	expect(response.headers.get('www-authenticate')).toBe(challenge);
	expect(mapped).toBe(0);
};

const invalid = (description?: string) =>
	`DPoP error="invalid_token"${description === undefined ? '' : `, error_description="${description}"`}, ${ALGS}`;

const unbound = invalid('a token bound to a DPoP key is required');

const dpopHeaders = async (access: string) => ({
	authorization: `DPoP ${access}`,
	dpop: await client.proof({
		method: 'GET',
		url: `${ORIGIN}/me`,
		token: access,
	}),
});

describe('clavixResource({ requireDpop: true })', () => {
	test('an unbound token as Bearer is refused', async () => {
		await refused(
			`Bearer ${await token({ cnf: undefined })}`,
			'dpop_binding_required',
			unbound,
		);
	});

	test('an unbound token under the DPoP scheme is refused', async () => {
		await refused(
			`DPoP ${await token({ cnf: undefined })}`,
			'dpop_binding_required',
			unbound,
		);
	});

	test('a cnf without jkt is no DPoP binding', async () => {
		await refused(
			`Bearer ${await token({ cnf: { 'x5t#S256': 'abc' } })}`,
			'dpop_binding_required',
			unbound,
		);
	});

	test('a bound token as Bearer is still dpop_required', async () => {
		await refused(
			`Bearer ${await token()}`,
			'dpop_required',
			invalid('the token is bound to a key: use the DPoP scheme with a proof'),
		);
	});

	test('a refused Bearer token is challenged with DPoP', async () => {
		await refused(
			`Bearer ${await token({ exp: now - 600, iat: now - 1200 })}`,
			'expired',
			invalid(),
		);
	});

	test('another scheme is challenged with DPoP alone', async () => {
		await refused('Basic YWRhOmFkYQ==', 'missing', `DPoP ${ALGS}`);
	});

	test('a valid DPoP request passes', async () => {
		const { app } = setUp();
		const response = await app.request('/me', {
			headers: await dpopHeaders(await token()),
		});
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ viewer: { id: 'ada' } });
	});

	test('a request with no token stays anonymous', async () => {
		const { app } = setUp();
		const response = await app.request('/me');
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ viewer: null });
	});

	test('streamViewer refuses an unbound token and keeps a proven one', async () => {
		const { app, resource } = setUp();
		const bearer = new Request(`${ORIGIN}/me`, {
			headers: {
				authorization: `Bearer ${await token({ cnf: undefined })}`,
			},
		});
		expect(await resource.streamViewer(bearer)).toBeNull();
		expect(mapped).toBe(0);
		await app.request('/me', { headers: await dpopHeaders(await token()) });
		expect(await resource.streamViewer(guarded as Request)).toEqual({
			id: 'ada',
		});
	});

	test('left out or false, an unbound Bearer token passes as before', async () => {
		const { app, resource } = setUp(false);
		const headers = {
			authorization: `Bearer ${await token({ cnf: undefined })}`,
		};
		expect((await app.request('/me', { headers })).status).toBe(200);
		expect(
			await resource.streamViewer(new Request(ORIGIN, { headers })),
		).toEqual({ id: 'ada' });
	});
});
