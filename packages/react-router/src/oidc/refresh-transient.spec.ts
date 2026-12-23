import { describe, expect, test } from 'bun:test';
import { APP, fakeIssuer } from '../../test/oidc/fake-issuer';
import { signedIn, thrown, viaFetch } from '../../test/oidc/relying-party';
import { OidcError } from './errors';

type Outage = 'network' | number | undefined;

/** A signed-in client whose token endpoint can be made to fail. */
async function withOutage(extra: Record<string, unknown> = {}) {
	const { issuer, cookie } = await signedIn({ expiresIn: 120 }, extra);
	const down: { token: Outage } = { token: undefined };
	const oidc = viaFetch(
		issuer,
		async (url, init) => {
			const grant = String(init?.body ?? '');
			if (grant.includes('grant_type=refresh_token') && down.token) {
				if (down.token === 'network') throw new TypeError('fetch failed');
				return new Response('down', { status: down.token });
			}
			return issuer.fetcher(url, init);
		},
		extra,
	);
	const request = () => new Request(`${APP}/`, { headers: { cookie } });
	return { issuer, oidc, down, request };
}

describe('a transient refresh failure', () => {
	for (const outage of ['network', 500, 503, 429, 408] as const) {
		test(`${outage}: requireOidcUser throws and keeps the cookie`, async () => {
			const { issuer, oidc, down, request } = await withOutage();
			down.token = outage;
			issuer.state.clock += 200_000;
			const error = await thrown(oidc.requireOidcUser(request()));
			expect(error).toBeInstanceOf(OidcError);
			expect((error as OidcError).code).toBe('refresh-failed');
			expect((error as OidcError).transient).toBe(true);
			expect((error as OidcError).headers.getSetCookie()).toEqual([]);
			// The provider is back: the same cookie still signs the visitor in.
			down.token = undefined;
			const user = await oidc.requireOidcUser(request());
			expect(user.accessToken).toBe('access-2');
		});
	}

	test('oidcUser gives null without clearing the cookie', async () => {
		const { issuer, oidc, down, request } = await withOutage();
		down.token = 503;
		issuer.state.clock += 200_000;
		expect(await oidc.oidcUser(request())).toBeNull();
	});

	test('a refusal is not transient and still signs out', async () => {
		const { issuer, oidc, down, request } = await withOutage();
		const user = await oidc.requireOidcUser(request());
		down.token = 400;
		issuer.state.clock += 200_000;
		const error = await thrown(oidc.refresh(user));
		expect((error as OidcError).transient).toBe(false);
		const response = (await thrown(
			oidc.requireOidcUser(request()),
		)) as Response;
		expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0');
	});

	test('a forced refresh that keeps the user reports why', async () => {
		const { oidc, down, request } = await withOutage();
		const user = await oidc.requireOidcUser(request());
		down.token = 'network';
		const failures: OidcError[] = [];
		const same = await oidc.refresh(user, {
			force: true,
			onFailure: (error) => failures.push(error),
		});
		expect(same).toBe(user);
		expect(failures.map((error) => error.transient)).toEqual([true]);
	});
});

/** A client that has not read discovery or the keys yet, with `path` answering `status`. */
async function withIssuerDown(path: string) {
	const { issuer, cookie } = await signedIn({ expiresIn: 120 });
	const down: { status: number | undefined } = { status: undefined };
	const oidc = viaFetch(issuer, async (url, init) =>
		down.status && new URL(url).pathname === path
			? new Response('down', { status: down.status })
			: issuer.fetcher(url, init),
	);
	const request = () => new Request(`${APP}/`, { headers: { cookie } });
	issuer.state.clock += 200_000;
	return { oidc, down, request };
}

describe('discovery or the keys down during a refresh', () => {
	for (const status of [503, 404]) {
		for (const path of ['/.well-known/openid-configuration', '/jwks']) {
			test(`${path} ${status}: transient, the cookie is kept`, async () => {
				const { oidc, down, request } = await withIssuerDown(path);
				down.status = status;
				const error = await thrown(oidc.requireOidcUser(request()));
				expect((error as OidcError).transient).toBe(true);
				expect((error as OidcError).headers.getSetCookie()).toEqual([]);
			});
		}
	}

	test('discovery back: the same cookie signs in', async () => {
		const { oidc, down, request } = await withIssuerDown(
			'/.well-known/openid-configuration',
		);
		down.status = 503;
		await thrown(oidc.requireOidcUser(request()));
		down.status = undefined;
		expect((await oidc.requireOidcUser(request())).accessToken).toBe(
			'access-2',
		);
	});
});

describe('a 404 from the token endpoint', () => {
	const failing = async (answer: () => Response) => {
		const { issuer, cookie } = await signedIn({ expiresIn: 120 });
		const oidc = viaFetch(issuer, async (url, init) =>
			String(init?.body ?? '').includes('grant_type=refresh_token')
				? answer()
				: issuer.fetcher(url, init),
		);
		issuer.state.clock += 200_000;
		return thrown(
			oidc.requireOidcUser(new Request(`${APP}/`, { headers: { cookie } })),
		);
	};

	test('without an OAuth error is transient', async () => {
		const error = await failing(
			() => new Response('not found', { status: 404 }),
		);
		expect((error as OidcError).transient).toBe(true);
	});

	test('with an OAuth error is a refusal that signs out', async () => {
		const response = (await failing(() =>
			Response.json({ error: 'invalid_grant' }, { status: 404 }),
		)) as Response;
		expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0');
	});
});

describe('two callers waiting on one failed refresh', () => {
	test('both get the transient error from one token call, and the next one retries', async () => {
		const { issuer, cookie } = await signedIn({ expiresIn: 120 });
		let calls = 0;
		const oidc = viaFetch(issuer, async (url, init) => {
			if (String(init?.body ?? '').includes('grant_type=refresh_token')) {
				calls++;
				if (calls === 1) {
					await Bun.sleep(20);
					return new Response('down', { status: 503 });
				}
			}
			return issuer.fetcher(url, init);
		});
		issuer.state.clock += 200_000;
		const request = () => new Request(`${APP}/`, { headers: { cookie } });
		const errors = await Promise.all([
			thrown(oidc.requireOidcUser(request())),
			thrown(oidc.requireOidcUser(request())),
		]);
		expect(errors.map((error) => (error as OidcError).transient)).toEqual([
			true,
			true,
		]);
		expect(calls).toBe(1);
		await oidc.requireOidcUser(request());
		expect(calls).toBe(2);
	});
});

describe('revocation and pushed requests', () => {
	for (const [status, transient] of [
		[503, true],
		[400, false],
	] as const) {
		test(`a revocation answered ${status}: transient ${transient}`, async () => {
			const errors: OidcError[] = [];
			const { oidc, cookie } = await signedIn(
				{ revocation: true, revokeStatus: status },
				{
					revokeOnLogout: true,
					onRevokeError: (error: OidcError) => errors.push(error),
				},
			);
			await oidc.logout(
				new Request(`${APP}/sign-out`, {
					method: 'POST',
					headers: { cookie, origin: APP },
				}),
			);
			expect(errors[0]?.transient).toBe(transient);
		});

		test(`a pushed request answered ${status}: transient ${transient}`, async () => {
			const issuer = fakeIssuer({ requirePar: true });
			const oidc = viaFetch(issuer, async (url, init) =>
				new URL(url).pathname === '/par'
					? new Response('no', { status })
					: issuer.fetcher(url, init),
			);
			const error = await thrown(oidc.signIn(new Request(`${APP}/sign-in`)));
			expect((error as OidcError).code).toBe('par-failed');
			expect((error as OidcError).transient).toBe(transient);
		});
	}
});

/** A signed-in client that has read no keys yet, with the key endpoint switchable. */
async function withKeys(extra: Record<string, unknown> = {}) {
	const { issuer, cookie } = await signedIn({ expiresIn: 120, ...extra });
	const keys = { down: false, served: 0, empty: false };
	const oidc = viaFetch(issuer, async (url, init) => {
		if (new URL(url).pathname !== '/jwks') return issuer.fetcher(url, init);
		if (keys.down) return new Response('down', { status: 503 });
		// No key in the first set: the id token's `kid` is unknown to it.
		if (keys.empty && keys.served++ === 0) return Response.json({ keys: [] });
		if (keys.empty) return new Response('down', { status: 503 });
		return issuer.fetcher(url, init);
	});
	const request = () => new Request(`${APP}/`, { headers: { cookie } });
	const refreshes = () =>
		issuer.state.tokenGrants.filter((grant) => grant === 'refresh_token')
			.length;
	return { issuer, oidc, keys, request, refreshes };
}

describe('the keys and a rotating refresh token', () => {
	test('keys down: no token request is sent and the cookie is kept', async () => {
		const { issuer, oidc, keys, request, refreshes } = await withKeys();
		keys.down = true;
		issuer.state.clock += 200_000;
		const error = await thrown(oidc.requireOidcUser(request()));
		expect((error as OidcError).transient).toBe(true);
		expect((error as OidcError).headers.getSetCookie()).toEqual([]);
		expect(refreshes()).toBe(0);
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
			const { issuer, oidc, keys, request, refreshes } = await withKeys();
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
			expect(refreshes()).toBe(1);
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
});
