import { describe, expect, test } from 'bun:test';
import { APP } from '../../test/oidc/fake-issuer';
import { signedIn, thrown, viaFetch } from '../../test/oidc/relying-party';
import type { OidcError } from './errors';

async function withKeys(extra: Record<string, unknown> = {}) {
	const { issuer, cookie } = await signedIn({ expiresIn: 120, ...extra });
	// `sets`: the key endpoint's next 200 bodies, the last one repeated.
	const keys = {
		down: false,
		served: 0,
		empty: false,
		sets: [] as unknown[],
		hugeToken: false,
		nullToken: false,
	};
	const oidc = viaFetch(issuer, async (url, init) => {
		const { pathname } = new URL(url);
		if (pathname === '/token' && keys.hugeToken) {
			const answer = await issuer.fetcher(url, init);
			return Response.json({
				...((await answer.json()) as object),
				access_token: 'a'.repeat(5000),
			});
		}
		if (pathname === '/token' && keys.nullToken) {
			const answer = await issuer.fetcher(url, init);
			return Response.json({
				...((await answer.json()) as object),
				refresh_token: null,
			});
		}
		if (pathname !== '/jwks') return issuer.fetcher(url, init);
		if (keys.down) return new Response('down', { status: 503 });
		// No key in the first set: the id token's `kid` is unknown to it.
		if (keys.empty && keys.served++ === 0) return Response.json({ keys: [] });
		if (keys.empty) return new Response('down', { status: 503 });
		if (keys.sets.length) {
			return Response.json(
				keys.sets.length > 1 ? keys.sets.shift() : keys.sets[0],
			);
		}
		return issuer.fetcher(url, init);
	});
	const request = () => new Request(`${APP}/`, { headers: { cookie } });
	/** The refresh tokens presented to the token endpoint, in order. */
	const sent = () =>
		issuer.state.tokenCalls
			.filter((call) => call.grant === 'refresh_token')
			.map((call) => call.body.get('refresh_token'));
	return { issuer, oidc, keys, request, sent };
}

describe('the keys and a rotating refresh token', () => {
	test('keys down: no token request is sent and the cookie is kept', async () => {
		const { issuer, oidc, keys, request, sent } = await withKeys();
		keys.down = true;
		issuer.state.clock += 200_000;
		const error = await thrown(oidc.requireOidcUser(request()));
		expect((error as OidcError).transient).toBe(true);
		expect((error as OidcError).headers.getSetCookie()).toEqual([]);
		expect(sent()).toEqual([]);
		keys.down = false;
		expect((await oidc.requireOidcUser(request())).accessToken).toBe(
			'access-2',
		);
	});

	// 20 seconds left of 120: due for a refresh, the access token still valid.
	for (const [title, wait] of [
		['ended access token', 200_000],
		['still valid access token', 100_000],
	] as const) {
		test(`unknown kid and a failed refetch end the session (${title})`, async () => {
			const { issuer, oidc, keys, request, sent } = await withKeys();
			keys.empty = true;
			issuer.state.clock += wait;
			for (let attempt = 0; attempt < 2; attempt++) {
				const response = (await thrown(
					oidc.requireOidcUser(request()),
				)) as Response;
				expect(response.status).toBe(302);
				expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0');
			}
			// The spent token is not presented a second time.
			expect(sent()).toEqual(['refresh-1']);
		});
	}

	test('refresh() throws, not transient, though the access token is valid', async () => {
		const { issuer, oidc, keys, request } = await withKeys();
		const user = await oidc.requireOidcUser(request());
		keys.empty = true;
		issuer.state.clock += 100_000;
		const error = await thrown(oidc.refresh(user));
		expect((error as OidcError).code).toBe('refresh-failed');
		expect((error as OidcError).transient).toBe(false);
	});

	test('the same refetch failure keeps a token that was not rotated', async () => {
		const { issuer, oidc, keys, request } = await withKeys({
			refreshRotates: false,
		});
		keys.empty = true;
		issuer.state.clock += 200_000;
		const error = await thrown(oidc.requireOidcUser(request()));
		expect((error as OidcError).transient).toBe(true);
		expect((error as OidcError).headers.getSetCookie()).toEqual([]);
	});

	test('a null refresh token in the answer is not a rotation', async () => {
		const { issuer, oidc, keys, request } = await withKeys({
			refreshRotates: false,
		});
		keys.nullToken = true;
		keys.empty = true;
		issuer.state.clock += 200_000;
		const error = await thrown(oidc.requireOidcUser(request()));
		expect((error as OidcError).transient).toBe(true);
		expect((error as OidcError).headers.getSetCookie()).toEqual([]);
	});
});

describe('any failure to keep a rotated refresh token', () => {
	type Fixture = Awaited<ReturnType<typeof withKeys>>;
	for (const [title, fail] of [
		[
			'the kid is unknown to a fetched key set',
			({ keys }) => {
				keys.sets = [{ keys: [] }];
			},
		],
		[
			'the refetched body is not a key set',
			({ keys }) => {
				keys.sets = [{ keys: [] }, { error: 'maintenance' }];
			},
		],
		[
			'the id token names another user',
			({ issuer }) => {
				issuer.state.claims = { sub: 'user-2' };
			},
		],
		[
			'the new token cookie is too large',
			({ keys }) => {
				keys.hugeToken = true;
			},
		],
	] as [string, (fixture: Fixture) => void][]) {
		test(`${title}: the session ends and the spent token is sent once`, async () => {
			const fixture = await withKeys();
			const { issuer, oidc, request, sent } = fixture;
			fail(fixture);
			// 50 seconds left of 120: due, the access token still valid.
			issuer.state.clock += 70_000;
			for (let attempt = 0; attempt < 2; attempt++) {
				const response = (await thrown(
					oidc.requireOidcUser(request()),
				)) as Response;
				expect(response.status).toBe(302);
				expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0');
			}
			expect(sent()).toEqual(['refresh-1']);
		});
	}

	test('refresh() keeps the reason a too large cookie ended the session', async () => {
		const { issuer, oidc, keys, request, sent } = await withKeys();
		const user = await oidc.requireOidcUser(request());
		keys.hugeToken = true;
		issuer.state.clock += 70_000;
		for (let attempt = 0; attempt < 2; attempt++) {
			const error = (await thrown(oidc.refresh(user))) as OidcError;
			expect(error.code).toBe('refresh-failed');
			expect(error.transient).toBe(false);
			expect((error.cause as OidcError).code).toBe('token-cookie-too-large');
		}
		expect(sent()).toEqual(['refresh-1']);
	});

	test('a too large cookie keeps the user when the token was not rotated', async () => {
		const { issuer, oidc, keys, request } = await withKeys({
			refreshRotates: false,
		});
		keys.hugeToken = true;
		issuer.state.clock += 70_000;
		const user = await oidc.requireOidcUser(request());
		expect(user.headers.getSetCookie()).toEqual([]);
	});
});

describe('a key endpoint that answers 200 with no key set', () => {
	for (const body of [
		{ error: 'maintenance' },
		{ keys: 'k1' },
		{ keys: [1] },
	]) {
		test(`${JSON.stringify(body)}: nothing is sent and the cookie is kept`, async () => {
			const { issuer, oidc, keys, request, sent } = await withKeys();
			keys.sets = [body];
			issuer.state.clock += 200_000;
			const error = (await thrown(
				oidc.requireOidcUser(request()),
			)) as OidcError;
			expect(error.transient).toBe(true);
			expect(error.headers.getSetCookie()).toEqual([]);
			expect(sent()).toEqual([]);
			// The bad body was not cached.
			keys.sets = [];
			await oidc.requireOidcUser(request());
			expect(sent()).toEqual(['refresh-1']);
		});
	}
});
