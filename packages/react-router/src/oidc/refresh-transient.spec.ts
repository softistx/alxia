import { describe, expect, test } from 'bun:test';
import { APP } from '../../test/oidc/fake-issuer';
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
