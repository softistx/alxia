import { describe, expect, test } from 'bun:test';
import { APP, cookiesOf } from '../../test/oidc/fake-issuer';
import { sessionCounter } from '../../test/oidc/limit';
import {
	type Issuer,
	open,
	relyingParty,
	signedIn,
	thrown,
	viaFetch,
} from '../../test/oidc/relying-party';
import { OidcError } from './errors';
import type { SessionLimit } from './session-limit';

type Client = ReturnType<typeof relyingParty>;

const get = (cookie: string, headers: Record<string, string> = {}) =>
	new Request(`${APP}/orders`, { headers: { cookie, ...headers } });

const post = (cookie: string) =>
	new Request(`${APP}/sign-out`, { method: 'POST', headers: { cookie } });

const refreshes = (issuer: Issuer) =>
	issuer.state.tokenCalls.filter((call) => call.grant === 'refresh_token')
		.length;

/** Past the access token's end: the next read must refresh. */
const expire = (issuer: Issuer) => {
	issuer.state.clock += 400_000;
};

/** Lets the forget timer of a finished flight run (`refreshFlightMs: 0`). */
const settle = () => Bun.sleep(5);

const REFUSE: SessionLimit = {
	check: () => ({ allowed: false, retryAfterSeconds: 12.2 }),
};

const BROKEN: SessionLimit = {
	check: () => {
		throw new Error('the store is down');
	},
};

/** A check whose store never answers. */
const hung = () => new Promise<never>(() => {});

/** A second sign-in of the same issuer and client. */
async function again(issuer: Issuer, oidc: Client) {
	const start = await oidc.signIn(new Request(`${APP}/sign-in`));
	const target = new URL(start.headers.get('location') as string);
	issuer.state.nonce = target.searchParams.get('nonce') as string;
	const done = await oidc.callback(
		new Request(
			`${APP}/auth/callback?code=abc&state=${target.searchParams.get('state')}`,
			{ headers: { cookie: cookiesOf(start) } },
		),
	);
	return cookiesOf(done);
}

/** A signed-in session, then a client of the same cookie that counts every call to the provider. */
async function limited(
	sessionLimit: SessionLimit,
	extra: Record<string, unknown> = {},
) {
	const { issuer, cookie } = await signedIn({ revocation: true });
	const fetched: string[] = [];
	const oidc = viaFetch(
		issuer,
		(url, init) => {
			fetched.push(url);
			return issuer.fetcher(url, init);
		},
		{ sessionLimit, refreshFlightMs: 0, ...extra },
	);
	return { issuer, oidc, cookie, fetched };
}

describe('a limited refresh', () => {
	test('is counted once per flight, as refresh', async () => {
		const { limit, visits } = sessionCounter(5);
		const { issuer, oidc, cookie } = await limited(limit);
		expect((await oidc.oidcUser(get(cookie)))?.accessToken).toBe('access-1');
		expect(visits).toEqual([]);
		expire(issuer);
		const users = await Promise.all(
			Array.from({ length: 6 }, () => oidc.oidcUser(get(cookie))),
		);
		expect(users.map((user) => user?.accessToken)).toEqual(
			Array(6).fill('access-2'),
		);
		expect(visits.map((visit) => visit.call)).toEqual(['refresh']);
		expect(refreshes(issuer)).toBe(1);
	});

	test('is not counted for a prefetch, nor without a cookie', async () => {
		const { limit, visits } = sessionCounter(5);
		const { issuer, oidc, cookie } = await limited(limit);
		expire(issuer);
		await oidc.oidcUser(get(cookie, { 'sec-purpose': 'prefetch' }));
		await oidc.oidcUser(new Request(`${APP}/orders`));
		expect(visits).toEqual([]);
		expect(refreshes(issuer)).toBe(0);
	});

	test('refused, calls nobody and fails as transient rate-limited, keeping the cookie', async () => {
		const { issuer, oidc, cookie, fetched } = await limited(REFUSE);
		expire(issuer);
		const error = (await thrown(
			oidc.requireOidcUser(get(cookie)),
		)) as OidcError;
		expect(error).toBeInstanceOf(OidcError);
		expect(error.code).toBe('rate-limited');
		expect(error.transient).toBe(true);
		expect(error.retryAfterSeconds).toBe(13);
		expect(error.headers.get('retry-after')).toBe('13');
		expect(error.headers.get('cache-control')).toBe('no-store');
		expect(error.headers.getSetCookie()).toEqual([]);
		expect(await oidc.oidcUser(get(cookie))).toBeNull();
		expect(fetched).toEqual([]);
	});

	test('refused with a valid access token, keeps the user and tells onFailure', async () => {
		const { issuer, oidc, cookie } = await limited(REFUSE);
		const user = await oidc.oidcUser(get(cookie));
		if (!user) throw new Error('expected a user');
		const failures: unknown[] = [];
		const kept = await oidc.refresh(user, {
			force: true,
			onFailure: (error) => failures.push(error),
		});
		expect(kept).toBe(user);
		expect((failures[0] as OidcError).code).toBe('rate-limited');
		expect(refreshes(issuer)).toBe(0);
	});

	test('refused while the access token is within the skew, keeps the user signed in', async () => {
		const { issuer, oidc, cookie } = await limited(REFUSE);
		issuer.state.clock += 250_000;
		expect((await oidc.requireOidcUser(get(cookie))).accessToken).toBe(
			'access-1',
		);
		expect(refreshes(issuer)).toBe(0);
	});

	test('works again after the wait, with the same cookie', async () => {
		const { limit, reset } = sessionCounter(0);
		let open = false;
		const { issuer, oidc, cookie } = await limited({
			check: (visit) => (open ? { allowed: true } : limit.check(visit)),
		});
		reset();
		expire(issuer);
		expect(await oidc.oidcUser(get(cookie))).toBeNull();
		open = true;
		expect((await oidc.oidcUser(get(cookie)))?.accessToken).toBe('access-2');
	});

	test('an asynchronous check is awaited', async () => {
		const { issuer, oidc, cookie } = await limited({
			check: async () => ({ allowed: false }),
		});
		expire(issuer);
		const error = (await thrown(
			oidc.requireOidcUser(get(cookie)),
		)) as OidcError;
		expect(error.code).toBe('rate-limited');
		expect(error.retryAfterSeconds).toBeUndefined();
		expect(error.headers.get('retry-after')).toBeNull();
	});

	test('a check that throws is a transient failure that keeps the session', async () => {
		const { issuer, oidc, cookie, fetched } = await limited(BROKEN);
		const user = await oidc.oidcUser(get(cookie));
		if (!user) throw new Error('expected a user');
		expect(await oidc.refresh(user, { force: true })).toBe(user);
		expire(issuer);
		const error = (await thrown(
			oidc.requireOidcUser(get(cookie)),
		)) as OidcError;
		expect(error).toBeInstanceOf(OidcError);
		expect(error.code).toBe('refresh-failed');
		expect(error.transient).toBe(true);
		expect((error.cause as Error).message).toBe('the store is down');
		expect(fetched).toEqual([]);
	});

	test('a check that answers nothing is the same', async () => {
		const { issuer, oidc, cookie } = await limited({
			check: () => undefined as never,
		});
		expire(issuer);
		const error = (await thrown(
			oidc.requireOidcUser(get(cookie)),
		)) as OidcError;
		expect(error.code).toBe('refresh-failed');
		expect(error.transient).toBe(true);
	});
});

describe('a check that never settles', () => {
	test('fails a refresh as transient, and the next one works once the store recovers', async () => {
		let down = true;
		const { issuer, oidc, cookie, fetched } = await limited(
			{ check: () => (down ? hung() : { allowed: true }) },
			{ issuerTimeoutMs: 200 },
		);
		expire(issuer);
		const errors = await Promise.all(
			[1, 2].map(() => thrown(oidc.requireOidcUser(get(cookie)))),
		);
		for (const error of errors as OidcError[]) {
			expect(error.code).toBe('refresh-failed');
			expect(error.transient).toBe(true);
			expect((error.cause as Error).message).toBe(
				'The session limit did not answer within 200 ms.',
			);
		}
		expect(fetched).toEqual([]);
		down = false;
		expect((await oidc.requireOidcUser(get(cookie))).accessToken).toBe(
			'access-2',
		);
	}, 2000);

	test('keeps a still-valid access token going', async () => {
		const { oidc, cookie } = await limited(
			{ check: hung },
			{ issuerTimeoutMs: 100 },
		);
		const user = await oidc.requireOidcUser(get(cookie));
		expect(await oidc.refresh(user, { force: true })).toBe(user);
	}, 2000);

	for (const [name, settled] of [
		['verdict', () => ({ allowed: true }) as const],
		[
			'rejection',
			() => {
				throw new Error('the store answered too late');
			},
		],
	] as const) {
		test(`ignores a late ${name}`, async () => {
			const late = Bun.sleep(150).then(settled);
			const { issuer, oidc, cookie, fetched } = await limited(
				{ check: () => late },
				{ issuerTimeoutMs: 50 },
			);
			expire(issuer);
			const error = (await thrown(
				oidc.requireOidcUser(get(cookie)),
			)) as OidcError;
			expect((error.cause as Error).message).toBe(
				'The session limit did not answer within 50 ms.',
			);
			await Bun.sleep(200);
			expect(fetched).toEqual([]);
		}, 2000);
	}
});

describe('the limit key', () => {
	const keyed = () => {
		const { limit, visits } = sessionCounter(10);
		return { limit, keys: () => visits.map((visit) => visit.key) };
	};

	test('is new after a rotation, the same for one copy, and names no token or subject', async () => {
		const { limit, keys } = keyed();
		const { issuer, oidc, cookie } = await limited(limit);
		expire(issuer);
		const first = await oidc.requireOidcUser(get(cookie));
		await settle();
		await oidc.oidcUser(get(cookie));
		await settle();
		expire(issuer);
		await oidc.oidcUser(get(cookiesOf(first.headers)));
		const [original, replayed, rotated] = keys();
		expect(replayed).toBe(original as string);
		expect(rotated).not.toBe(original as string);
		for (const key of [original, rotated]) {
			expect(key).toMatch(/^[\w-]{43}$/);
			for (const secret of ['user-1', 'id.test', 'access-', 'refresh-']) {
				expect(key).not.toContain(secret);
			}
		}
	});

	test('keeps two sessions of one subject apart, with and without a sid', async () => {
		const { limit, visits } = sessionCounter(1);
		const issuer = open();
		const oidc = relyingParty(issuer, {
			sessionLimit: limit,
			refreshFlightMs: 0,
		});
		const accounts: Record<string, unknown>[] = [
			{},
			{},
			{ sid: 'one' },
			{ sid: 'one' },
		];
		const cookies: string[] = [];
		for (const claims of accounts) {
			issuer.state.claims = claims;
			cookies.push(await again(issuer, oidc));
		}
		expire(issuer);
		for (const [index, cookie] of cookies.entries()) {
			issuer.state.claims = accounts[index] as Record<string, unknown>;
			expect(await oidc.oidcUser(get(cookie))).not.toBeNull();
			await settle();
		}
		expect(new Set(visits.map((visit) => visit.key)).size).toBe(4);
	});

	/** A signed-in cookie whose refresh token is `token`. */
	const holding = (issuer: Issuer, token: string) =>
		again(
			issuer,
			viaFetch(issuer, async (url, init) => {
				const response = await issuer.fetcher(url, init);
				if (!url.endsWith('/token')) return response;
				const body = (await response.json()) as object;
				return Response.json({ ...body, refresh_token: token });
			}),
		);

	test('differs between two clients', async () => {
		const { limit, keys } = keyed();
		const issuer = open({ revocation: true });
		const cookie = await holding(issuer, 'one-token');
		for (const clientId of ['app', 'other']) {
			const oidc = relyingParty(issuer, {
				clientId,
				sessionLimit: limit,
				revokeOnLogout: true,
			});
			await oidc.logout(post(cookie));
		}
		expect(new Set(keys()).size).toBe(2);
	});

	test('differs when the client id and the token split the same characters differently', async () => {
		const { limit, keys } = keyed();
		const issuer = open({ revocation: true });
		for (const [clientId, token] of [
			['app', 'x-token'],
			['appx', '-token'],
		] as const) {
			const cookie = await holding(issuer, token);
			const oidc = relyingParty(issuer, {
				clientId,
				sessionLimit: limit,
				revokeOnLogout: true,
			});
			await oidc.logout(post(cookie));
		}
		expect(new Set(keys()).size).toBe(2);
	});

	test('a stale copy past its budget leaves the live session its refresh and its revocation', async () => {
		const { limit } = sessionCounter(1);
		const {
			issuer,
			oidc,
			cookie: stale,
		} = await limited(limit, { revokeOnLogout: true });
		expire(issuer);
		const first = await oidc.requireOidcUser(get(stale));
		await settle();
		for (let i = 0; i < 5; i++) {
			await oidc.oidcUser(get(stale));
			await oidc.logout(post(stale));
			await settle();
		}
		expect(refreshes(issuer)).toBe(1);
		// The one sign-out the stale copy was allowed: its two tokens.
		expect(issuer.state.revokeCalls).toHaveLength(2);
		expire(issuer);
		const second = await oidc.requireOidcUser(get(cookiesOf(first.headers)));
		expect(second.accessToken).toBe('access-3');
		await oidc.logout(post(cookiesOf(second.headers)));
		expect(issuer.state.revokeCalls).toHaveLength(4);
		expect(issuer.state.revokeCalls[2]?.body.get('token')).toBe('refresh-3');
	});
});

describe('a replayed expired cookie', () => {
	// A refusal for good is remembered (spent.spec.ts): one call, not three.
	const cases = [
		['answered with tokens', {}, 3],
		['refused by the provider', { refreshFails: true }, 1],
	] as const;

	for (const [name, options, calls] of cases) {
		test(`makes at most the allowed token calls, ${name}`, async () => {
			const { limit } = sessionCounter(3);
			const { issuer, cookie } = await signedIn(options);
			const oidc = relyingParty(issuer, {
				sessionLimit: limit,
				refreshFlightMs: 0,
			});
			expire(issuer);
			for (let i = 0; i < 10; i++) {
				await oidc.oidcUser(get(cookie));
				await settle();
			}
			expect(refreshes(issuer)).toBe(calls);
		});
	}

	test('makes at most the allowed token calls while the provider answers 503', async () => {
		const { limit } = sessionCounter(3);
		const { issuer, cookie } = await signedIn();
		let calls = 0;
		const oidc = viaFetch(
			issuer,
			(url, init) => {
				if (!url.endsWith('/token')) return issuer.fetcher(url, init);
				calls++;
				return Promise.resolve(new Response('down', { status: 503 }));
			},
			{ sessionLimit: limit },
		);
		expire(issuer);
		const codes: string[] = [];
		for (let i = 0; i < 10; i++) {
			const error = await thrown(oidc.requireOidcUser(get(cookie)));
			codes.push((error as OidcError).code);
		}
		expect(calls).toBe(3);
		expect(codes).toEqual([
			...Array(3).fill('refresh-failed'),
			...Array(7).fill('rate-limited'),
		]);
	});
});

describe('a limited sign-out', () => {
	const out = async (
		sessionLimit: SessionLimit,
		over: Parameters<typeof signedIn>[0] = {},
		extra: Record<string, unknown> = {},
	) => {
		const failures: OidcError[] = [];
		const { issuer, cookie } = await signedIn({ revocation: true, ...over });
		const oidc = relyingParty(issuer, {
			sessionLimit,
			revokeOnLogout: true,
			onRevokeError: (error: OidcError) => failures.push(error),
			...extra,
		});
		return { issuer, oidc, cookie, failures };
	};

	const assertSignedOut = (response: Response) => {
		expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0');
		const target = new URL(response.headers.get('location') as string);
		expect(target.pathname).toBe('/logout');
		expect(target.searchParams.get('id_token_hint')).toBeTruthy();
	};

	test('is counted as sign-out, apart from refresh, under the key of the token presented', async () => {
		const { limit, visits } = sessionCounter(1);
		const { issuer, oidc, cookie, failures } = await out(limit);
		expire(issuer);
		await oidc.requireOidcUser(get(cookie));
		assertSignedOut(await oidc.logout(post(cookie)));
		expect(visits.map((visit) => visit.call)).toEqual(['refresh', 'sign-out']);
		expect(visits[1]?.key).toBe(visits[0]?.key as string);
		expect(issuer.state.revokeCalls).toHaveLength(2);
		expect(failures).toEqual([]);
	});

	test('refused, still clears the cookie and leaves for end-session, only skipping revocation', async () => {
		const { issuer, oidc, cookie, failures } = await out(REFUSE);
		assertSignedOut(await oidc.logout(post(cookie)));
		expect(issuer.state.revokeCalls).toEqual([]);
		expect(failures).toHaveLength(1);
		expect(failures[0]?.code).toBe('rate-limited');
		expect(failures[0]?.retryAfterSeconds).toBe(13);
	});

	test('replayed while revocation fails, makes at most the allowed revocations', async () => {
		const { limit } = sessionCounter(2);
		const { issuer, oidc, cookie } = await out(limit, { revokeStatus: 503 });
		for (let i = 0; i < 10; i++) {
			assertSignedOut(await oidc.logout(post(cookie)));
		}
		expect(issuer.state.revokeCalls).toHaveLength(4);
	});

	test('an onRevokeError that throws does not stop it', async () => {
		const { oidc, cookie } = await out(
			REFUSE,
			{},
			{
				onRevokeError: () => {
					throw new Error('the hook is broken');
				},
			},
		);
		assertSignedOut(await oidc.logout(post(cookie)));
	});

	test('a check that throws does not stop the revocation', async () => {
		const { issuer, oidc, cookie, failures } = await out(BROKEN);
		assertSignedOut(await oidc.logout(post(cookie)));
		expect(issuer.state.revokeCalls).toHaveLength(2);
		expect(failures).toEqual([]);
	});

	test('a check that never settles still answers, clears the cookie and revokes', async () => {
		const { issuer, oidc, cookie, failures } = await out(
			{ check: hung },
			{},
			{ revokeTimeoutMs: 400 },
		);
		assertSignedOut(await oidc.logout(post(cookie)));
		expect(issuer.state.revokeCalls).toHaveLength(2);
		expect(failures).toEqual([]);
	}, 2000);

	test('a check and a revocation that never settle share revokeTimeoutMs', async () => {
		const failures: OidcError[] = [];
		const { issuer, cookie } = await signedIn({ revocation: true });
		const oidc = viaFetch(
			issuer,
			(url, init) =>
				url.endsWith('/revoke') ? hung() : issuer.fetcher(url, init),
			{
				sessionLimit: { check: hung },
				revokeOnLogout: true,
				revokeTimeoutMs: 1000,
				onRevokeError: (error: OidcError) => failures.push(error),
			},
		);
		const started = performance.now();
		assertSignedOut(await oidc.logout(post(cookie)));
		const elapsed = performance.now() - started;
		expect(elapsed).toBeGreaterThan(900);
		expect(elapsed).toBeLessThan(1400);
		expect(failures.map((error) => error.code)).toEqual(['revoke-failed']);
	}, 3000);

	test('a quick check leaves the revocation nearly the whole budget', async () => {
		const { issuer, cookie } = await signedIn({ revocation: true });
		let revoked = 0;
		const oidc = viaFetch(
			issuer,
			async (url, init) => {
				if (url.endsWith('/revoke') && revoked++ === 0) await Bun.sleep(700);
				return issuer.fetcher(url, init);
			},
			{
				sessionLimit: { check: () => ({ allowed: true }) },
				revokeOnLogout: true,
				revokeTimeoutMs: 1000,
			},
		);
		assertSignedOut(await oidc.logout(post(cookie)));
		expect(issuer.state.revokeCalls).toHaveLength(2);
	}, 3000);

	test('counts nothing when no revocation would be made', async () => {
		const { limit, visits } = sessionCounter(0);
		const { oidc, cookie } = await out(limit);
		await oidc.logout(post(''));
		await oidc.logout(post('__Host-app_oidc=nonsense'));
		const quiet = await out(limit, {}, { revokeOnLogout: false });
		await quiet.oidc.logout(post(quiet.cookie));
		const without = await out(limit, { revocation: false });
		await without.oidc.logout(post(without.cookie));
		expect(cookie).not.toBe('');
		expect(visits).toEqual([]);
	});
});
