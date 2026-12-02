import { describe, expect, expectTypeOf, test } from 'bun:test';
import { alxia, type Reply } from '@softistx/alxia';
import { z } from 'zod';
import {
	type Bearer,
	type BearerExtension,
	bearer,
	type UnauthorizedBody,
} from './bearer';
import type {
	UnauthorizedProblem,
	UnavailableBody,
	UnavailableProblem,
} from './index';
import { createJwt } from './jwt';

const jwt = createJwt({ secret: 'a-secret-of-at-least-thirty-two-bytes!' });
const token = await jwt.sign({ sub: 'ada' });

type Extra = 'needs_proof' | 'nope';
const seen: { scheme: string; token: string }[] = [];
const extension: BearerExtension<Extra> = {
	schemes: ['DPoP'],
	bound({ scheme, token: presented, request }) {
		seen.push({ scheme, token: presented });
		if (request.headers.get('x-proof') === 'none') {
			return { reason: 'needs_proof', headers: { 'x-nonce': 'n1' } };
		}
		if (request.headers.get('x-proof') === 'nope') return { reason: 'nope' };
		if (request.headers.get('x-proof') === 'stamp') {
			return { headers: { 'x-stamped': 'yes' } };
		}
		return undefined;
	},
	challenge: (reason, scheme) =>
		reason === 'missing'
			? 'Bearer, DPoP algs="ES256"'
			: scheme === 'DPoP'
				? `DPoP error="${reason}"`
				: undefined,
};

const app = alxia()
	.use(bearer({ jwt, cookie: 'session', extension }))
	.get('/me', ({ user, reply }) => reply(200, { sub: user.sub }));
const problem = alxia({ errors: 'problem' })
	.use(bearer({ jwt, extension }))
	.get('/me', ({ reply }) => reply(200, {}));

interface Requestable {
	request(path: string, init?: RequestInit): Response | Promise<Response>;
}

const get = (headers: Record<string, string>, target: Requestable = app) =>
	target.request('/me', { headers });

describe('bearer() extension', () => {
	test('reads the extra scheme without case, and tells bound() which scheme', async () => {
		seen.length = 0;
		expect((await get({ authorization: `dpop ${token}` })).status).toBe(200);
		expect((await get({ authorization: `Bearer ${token}` })).status).toBe(200);
		expect((await get({ cookie: `session=${token}` })).status).toBe(200);
		expect(seen.map((s) => s.scheme)).toEqual(['DPoP', 'Bearer', 'cookie']);
		expect(seen[0]?.token).toBe(token);
	});

	test('an unknown scheme is still a missing token', async () => {
		const response = await get({ authorization: `Basic ${token}` });
		expect(response.status).toBe(401);
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer, DPoP algs="ES256"',
		);
	});

	test('a header naming a known scheme that does not parse is refused, not replaced by the cookie', async () => {
		for (const authorization of ['Bearer', 'DPoP', 'DPoP a b', 'bearer ']) {
			const response = await get({
				authorization,
				cookie: `session=${token}`,
			});
			expect(response.status).toBe(401);
			expect((await response.json()).reason).toBe('missing');
		}
	});

	test('bound() refuses with its reason and headers; the challenge provider words it', async () => {
		const response = await get({
			authorization: `DPoP ${token}`,
			'x-proof': 'none',
		});
		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({
			error: 'unauthorized',
			reason: 'needs_proof',
		});
		expect(response.headers.get('x-nonce')).toBe('n1');
		expect(response.headers.get('www-authenticate')).toBe(
			'DPoP error="needs_proof"',
		);
	});

	test('a challenge of undefined falls back to the Bearer default', async () => {
		const response = await get({
			authorization: `Bearer ${token}`,
			'x-proof': 'nope',
		});
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer error="invalid_token"',
		);
	});

	test('a token that fails verification under the extra scheme gets its challenge', async () => {
		const response = await get({ authorization: 'DPoP a.b.c' });
		expect(response.status).toBe(401);
		expect(response.headers.get('www-authenticate')).toBe(
			'DPoP error="malformed"',
		);
	});

	test('the refusal is a problem under errors: problem, wording unchanged', async () => {
		const response = await get(
			{ authorization: `DPoP ${token}`, 'x-proof': 'nope' },
			problem,
		);
		expect(response.headers.get('content-type')).toContain('problem+json');
		expect(await response.json()).toMatchObject({
			status: 401,
			reason: 'nope',
			detail: 'The bearer token is refused: nope',
		});
	});

	test('without an extension, an extra scheme is not read', async () => {
		const plain = alxia()
			.use(bearer({ jwt }))
			.get('/me', ({ reply }) => reply(200, {}));
		expect((await get({ authorization: `DPoP ${token}` }, plain)).status).toBe(
			401,
		);
	});

	test('bound() returning headers lets the request on and the 200 carries them', async () => {
		const response = await get({
			authorization: `DPoP ${token}`,
			'x-proof': 'stamp',
		});
		expect(response.status).toBe(200);
		expect(response.headers.get('x-stamped')).toBe('yes');
		expect(await response.json()).toEqual({ sub: 'ada' });
	});

	test('the headers are added under a schema too', async () => {
		const withSchema = alxia()
			.use(
				bearer({
					jwt,
					extension,
					schema: z.object({ sub: z.string() }),
				}),
			)
			.get('/me', ({ user, reply }) => reply(200, { sub: user.sub }));
		const response = await get(
			{ authorization: `DPoP ${token}`, 'x-proof': 'stamp' },
			withSchema,
		);
		expect(response.headers.get('x-stamped')).toBe('yes');
	});
});

describe('bearer() extension types', () => {
	test('bound() may only refuse with a declared reason', () => {
		const strict: BearerExtension<'a'> = {
			schemes: [],
			// @ts-expect-error 'other' is not in Extra
			bound: () => ({ reason: 'other' }),
			challenge: () => undefined,
		};
		expect(strict.schemes).toEqual([]);
	});

	test("the route's 401 reason includes Extra", () => {
		type Out = Awaited<ReturnType<Bearer<undefined, Extra>>>;
		type Body = Out extends infer O
			? O extends Reply<401, infer B>
				? B
				: never
			: never;
		const reason: Extract<Body, UnauthorizedBody<Extra>>['reason'] =
			'needs_proof';
		// @ts-expect-error not a reason
		const bad: Extract<Body, UnauthorizedBody<Extra>>['reason'] = 'other';
		expect([reason, bad].length).toBe(2);
	});

	test("the route's reply includes the 503, and the 401 is unchanged", () => {
		type Out = Awaited<ReturnType<Bearer<undefined, Extra>>>;
		expectTypeOf<Extract<Out, Reply<503, unknown>>>().toEqualTypeOf<
			Reply<503, UnavailableBody | UnavailableProblem>
		>();
		expectTypeOf<Extract<Out, Reply<401, unknown>>>().toEqualTypeOf<
			Reply<401, UnauthorizedBody<Extra> | UnauthorizedProblem<Extra>>
		>();
	});
});
