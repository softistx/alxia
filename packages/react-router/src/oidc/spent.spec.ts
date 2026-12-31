import { describe, expect, test } from 'bun:test';
import { APP, cookiesOf } from '../../test/oidc/fake-issuer';
import { sessionCounter } from '../../test/oidc/limit';
import {
	type Issuer,
	relyingParty,
	signedIn,
	viaFetch,
} from '../../test/oidc/relying-party';
import type { OidcError } from './errors';
import { spentMemory } from './spent';

const get = (cookie: string) =>
	new Request(`${APP}/orders`, { headers: { cookie } });

const post = (cookie: string) =>
	new Request(`${APP}/sign-out`, { method: 'POST', headers: { cookie } });

const refreshes = (issuer: Issuer) =>
	issuer.state.tokenCalls.filter((call) => call.grant === 'refresh_token');

/** Past the access token's end: the next read must refresh. */
const expire = (issuer: Issuer) => {
	issuer.state.clock += 400_000;
};

/** Lets the forget timer of a finished flight run (`refreshFlightMs: 0`). */
const settle = () => Bun.sleep(5);

/** A session refreshed `count` times at a rotating issuer: the copies left behind, and the live one. */
async function rotated(count: number, extra: Record<string, unknown>) {
	const { issuer, cookie } = await signedIn({ refuseReusedRefresh: true });
	const oidc = relyingParty(issuer, { refreshFlightMs: 0, ...extra });
	const dead: string[] = [];
	let live = cookie;
	for (let i = 0; i < count; i++) {
		expire(issuer);
		const user = await oidc.requireOidcUser(get(live));
		dead.push(live);
		live = cookiesOf(user.headers);
		await settle();
	}
	expire(issuer);
	return { issuer, oidc, dead, live };
}

/** A copy whose refresh token is spent while its access token is still valid. */
async function spentCopy(extra: Record<string, unknown>) {
	const { issuer, cookie } = await signedIn({ refuseReusedRefresh: true });
	const oidc = relyingParty(issuer, { refreshFlightMs: 0, ...extra });
	const user = await oidc.requireOidcUser(get(cookie));
	await oidc.refresh(user, { force: true });
	await settle();
	const copy = await oidc.requireOidcUser(get(cookie));
	const refuse = async () => {
		let failure: OidcError | undefined;
		const kept = await oidc.refresh(copy, {
			force: true,
			onFailure: (error) => {
				failure = error;
			},
		});
		expect(kept).toBe(copy);
		await settle();
		return failure as OidcError;
	};
	return { issuer, refuse };
}

describe('a refresh token the issuer refused', () => {
	test('costs one call per dead copy, however often each is replayed', async () => {
		const { limit } = sessionCounter(3);
		const { issuer, oidc, dead, live } = await rotated(20, {
			sessionLimit: limit,
		});
		const before = refreshes(issuer).length;
		for (let i = 0; i < 10; i++) {
			for (const cookie of dead) await oidc.oidcUser(get(cookie));
			await settle();
		}
		expect(refreshes(issuer).length - before).toBe(20);
		expect((await oidc.requireOidcUser(get(live))).accessToken).toBe(
			'access-22',
		);
	});

	test('fails the same way again, asking neither the limit nor the issuer', async () => {
		const { limit, visits } = sessionCounter(10);
		const { issuer, refuse } = await spentCopy({ sessionLimit: limit });
		const first = await refuse();
		const [asked, called] = [visits.length, refreshes(issuer).length];
		const second = await refuse();
		expect(visits.length).toBe(asked);
		expect(refreshes(issuer).length).toBe(called);
		expect(second).not.toBe(first);
		expect(second.code).toBe('refresh-failed');
		expect(second.transient).toBe(false);
		expect(second.message).toBe(first.message);
		expect(second.message).toContain('invalid_grant');
	});

	test('is asked about each time without a sessionLimit, as before', async () => {
		const { issuer, refuse } = await spentCopy({});
		await refuse();
		const called = refreshes(issuer).length;
		await refuse();
		expect(refreshes(issuer).length).toBe(called + 1);
	});

	test('is asked about again after the session lifetime', async () => {
		const { limit } = sessionCounter(10);
		const { issuer, oidc, dead } = await rotated(1, {
			sessionLimit: limit,
			sessionSeconds: 3600,
		});
		const copy = get(dead[0] as string);
		const before = refreshes(issuer).length;
		for (const wait of [0, 3_599_000, 2000, 0]) {
			issuer.state.clock += wait;
			await oidc.oidcUser(copy);
			await settle();
		}
		expect(refreshes(issuer).length - before).toBe(2);
	});

	const passing: [string, () => Response | Promise<Response>][] = [
		['a 503', () => Response.json({ error: 'invalid_grant' }, { status: 503 })],
		['a 429', () => Response.json({ error: 'invalid_grant' }, { status: 429 })],
		['a network failure', () => Promise.reject(new TypeError('offline'))],
		['a timeout', () => new Promise<Response>(() => {})],
		[
			'invalid_client',
			() => Response.json({ error: 'invalid_client' }, { status: 401 }),
		],
		[
			'invalid_dpop_proof',
			() => Response.json({ error: 'invalid_dpop_proof' }, { status: 400 }),
		],
		[
			'use_dpop_nonce',
			() => Response.json({ error: 'use_dpop_nonce' }, { status: 400 }),
		],
	];
	for (const [name, answer] of passing) {
		test(`is not remembered after ${name}`, async () => {
			const { limit } = sessionCounter(10);
			const { issuer, cookie } = await signedIn();
			let calls = 0;
			const oidc = viaFetch(
				issuer,
				(url, init) =>
					url.endsWith('/token') && calls++ === 0
						? Promise.resolve(answer())
						: issuer.fetcher(url, init),
				{ sessionLimit: limit, issuerTimeoutMs: 100 },
			);
			expire(issuer);
			expect(await oidc.oidcUser(get(cookie))).toBeNull();
			await settle();
			expect((await oidc.oidcUser(get(cookie)))?.accessToken).toBe('access-2');
			expect(calls).toBe(2);
		});
	}
});

describe('a revocation already made', () => {
	/** A signed-in cookie, and a client that revokes and counts, `max` sign-outs for each key. */
	async function revoking(over: Parameters<typeof signedIn>[0] = {}, max = 3) {
		const failures: OidcError[] = [];
		const { limit, visits } = sessionCounter(max);
		const { issuer, cookie } = await signedIn({ revocation: true, ...over });
		const extra = {
			sessionLimit: limit,
			revokeOnLogout: true,
			refreshFlightMs: 0,
			onRevokeError: (error: OidcError) => failures.push(error),
		};
		const oidc = relyingParty(issuer, extra);
		return { issuer, oidc, cookie, failures, visits, extra };
	}

	test('is not repeated by the same signed-out copy', async () => {
		const { issuer, oidc, cookie, failures, visits } = await revoking();
		for (let i = 0; i < 10; i++) {
			const response = await oidc.logout(post(cookie));
			expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0');
			const target = new URL(response.headers.get('location') as string);
			expect(target.pathname).toBe('/logout');
			expect(target.searchParams.has('id_token_hint')).toBe(true);
		}
		expect(issuer.state.revokeCalls).toHaveLength(2);
		expect(visits).toHaveLength(1);
		expect(failures).toEqual([]);
	});

	test('does not cover a new access token on the same refresh token', async () => {
		const { issuer, oidc, cookie } = await revoking({ refreshRotates: false });
		const user = await oidc.requireOidcUser(get(cookie));
		const next = await oidc.refresh(user, { force: true });
		await oidc.logout(post(cookie));
		await oidc.logout(post(cookiesOf(next.headers)));
		expect(
			issuer.state.revokeCalls.map((call) => call.body.get('token')),
		).toEqual(['refresh-1', 'access-1', 'refresh-1', 'access-2']);
	});

	test('is tried again when it failed', async () => {
		const { issuer, oidc, cookie, failures } = await revoking({
			revokeStatus: 503,
		});
		await oidc.logout(post(cookie));
		issuer.state.revokeStatus = 200;
		await oidc.logout(post(cookie));
		await oidc.logout(post(cookie));
		expect(issuer.state.revokeCalls).toHaveLength(4);
		expect(failures).toHaveLength(2);
	});

	for (const [revoked, failing] of [
		['refresh', 2],
		['access', 1],
	] as const) {
		test(`is tried again when only the ${revoked} token was revoked`, async () => {
			const { issuer, cookie, extra, failures } = await revoking();
			let calls = 0;
			const oidc = viaFetch(
				issuer,
				(url, init) =>
					url.endsWith('/revoke') && ++calls === failing
						? Promise.resolve(new Response(null, { status: 503 }))
						: issuer.fetcher(url, init),
				extra,
			);
			for (let i = 0; i < 3; i++) await oidc.logout(post(cookie));
			expect(calls).toBe(4);
			expect(failures).toHaveLength(1);
		});
	}

	test('is not remembered for a sign-out the limit refused', async () => {
		let open = false;
		const { issuer, cookie, extra } = await revoking();
		const oidc = relyingParty(issuer, {
			...extra,
			sessionLimit: { check: () => ({ allowed: open }) },
		});
		await oidc.logout(post(cookie));
		open = true;
		await oidc.logout(post(cookie));
		expect(issuer.state.revokeCalls).toHaveLength(2);
	});

	test('is repeated each time without a sessionLimit, as before', async () => {
		const { issuer, cookie } = await signedIn({ revocation: true });
		const oidc = relyingParty(issuer, { revokeOnLogout: true });
		await oidc.logout(post(cookie));
		await oidc.logout(post(cookie));
		expect(issuer.state.revokeCalls).toHaveLength(4);
	});
});

describe('the memory of spent tokens', () => {
	test('drops the oldest entry past its bound', () => {
		const memory = spentMemory<number>({ now: () => 0, ttlMs: 1000, max: 3 });
		for (const value of [1, 2, 3, 4]) memory.set(`key-${value}`, value);
		expect([1, 2, 3, 4].map((value) => memory.get(`key-${value}`))).toEqual([
			undefined,
			2,
			3,
			4,
		]);
	});

	test('counts an entry written again as the newest', () => {
		const memory = spentMemory<true>({ now: () => 0, ttlMs: 1000, max: 2 });
		memory.set('a', true);
		memory.set('b', true);
		memory.set('a', true);
		memory.set('c', true);
		expect(memory.get('a')).toBe(true);
		expect(memory.get('b')).toBeUndefined();
	});

	test('forgets an entry once its time is over', () => {
		let now = 0;
		const memory = spentMemory<true>({ now: () => now, ttlMs: 1000 });
		memory.set('a', true);
		now = 999;
		expect(memory.get('a')).toBe(true);
		now = 1000;
		expect(memory.get('a')).toBeUndefined();
	});

	test('holds 10,000 entries by default', () => {
		const memory = spentMemory<true>({ now: () => 0, ttlMs: 1000 });
		for (let i = 0; i <= 10_000; i++) memory.set(`key-${i}`, true);
		expect(memory.get('key-0')).toBeUndefined();
		expect(memory.get('key-1')).toBe(true);
		expect(memory.get('key-10000')).toBe(true);
	});
});
