import { describe, expect, test } from 'bun:test';
import { APP } from '../../test/oidc/fake-issuer';
import {
	callbackRequest,
	open,
	startSignIn,
	thrown,
	viaFetch,
} from '../../test/oidc/relying-party';
import type { OidcError } from './errors';

const never = () => new Promise<Response>(() => undefined);

describe('a deadline on the calls to the issuer', () => {
	test('a discovery that never answers is a transient failure, and is read again', async () => {
		const issuer = open();
		let silent = true;
		const oidc = viaFetch(
			issuer,
			(url, init) => (silent ? never() : issuer.fetcher(url, init)),
			{ issuerTimeoutMs: 30 },
		);
		const request = () => new Request(`${APP}/sign-in`);
		const error = (await thrown(oidc.signIn(request()))) as OidcError;
		expect(error.code).toBe('discovery-failed');
		expect(error.transient).toBe(true);
		silent = false;
		expect((await oidc.signIn(request())).status).toBe(302);
	});

	test('a token endpoint that stalls on a refresh keeps the session', async () => {
		const issuer = open({ expiresIn: 30 });
		let silent = false;
		let refreshes = 0;
		const oidc = viaFetch(
			issuer,
			(url, init) => {
				if (!silent || !url.endsWith('/token'))
					return issuer.fetcher(url, init);
				refreshes += 1;
				// Headers in time, a body that never ends.
				return Promise.resolve(new Response(new ReadableStream()));
			},
			{ issuerTimeoutMs: 30 },
		);
		const { target, challenge } = await startSignIn(oidc, issuer);
		const done = await oidc.callback(
			callbackRequest(
				`code=abc&state=${target.searchParams.get('state')}`,
				challenge,
			),
		);
		const cookie = done.headers
			.getSetCookie()
			.map((line) => line.split(';')[0])
			.join('; ');
		issuer.state.clock += 60_000;
		silent = true;
		const error = (await thrown(
			oidc.requireOidcUser(
				new Request(`${APP}/orders`, { headers: { cookie } }),
			),
		)) as OidcError;
		expect(error.code).toBe('refresh-failed');
		expect(error.transient).toBe(true);
		expect(refreshes).toBe(1);
	});

	test('the calls to the issuer carry a signal that aborts; the default is set', async () => {
		const issuer = open();
		const signals: (AbortSignal | null | undefined)[] = [];
		const oidc = viaFetch(issuer, (url, init) => {
			signals.push(init?.signal);
			return issuer.fetcher(url, init);
		});
		await startSignIn(oidc, issuer);
		expect(signals.length).toBeGreaterThan(0);
		for (const signal of signals) expect(signal).toBeInstanceOf(AbortSignal);
	});

	test('issuerTimeoutMs is checked', () => {
		for (const issuerTimeoutMs of [0, -1, Number.NaN, 2 ** 31]) {
			expect(() =>
				viaFetch(open(), fetch as never, { issuerTimeoutMs }),
			).toThrow(TypeError);
		}
	});
});
