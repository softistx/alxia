import { describe, expect, test } from 'bun:test';
import {
	callbackRequest,
	open,
	relyingParty,
	startSignIn,
	thrown,
	viaFetch,
} from '../../test/oidc/relying-party';
import type { OidcError } from './errors';

describe('one error per caller', () => {
	test('two callbacks sharing one failed discovery each get their own error, cookie and next', async () => {
		const issuer = open();
		const starting = relyingParty(issuer);
		const first = await startSignIn(starting, issuer, '/a');
		const second = await startSignIn(starting, issuer, '/b');
		// Same secret, discovery not read yet, and down.
		// The answer waits, so both callbacks share the one discovery.
		const down = viaFetch(issuer, async () => {
			await Bun.sleep(20);
			return new Response(null, { status: 503 });
		});
		const errors = (await Promise.all(
			[first, second].map((start) =>
				thrown(
					down.callback(
						callbackRequest(
							`code=abc&state=${start.target.searchParams.get('state')}`,
							start.challenge,
						),
					),
				),
			),
		)) as OidcError[];
		const [one, two] = errors;
		expect(one).not.toBe(two);
		expect(one?.headers).not.toBe(two?.headers);
		for (const error of errors) {
			expect(error.code).toBe('discovery-failed');
			expect(error.transient).toBe(true);
			expect(error.headers.getSetCookie()).toHaveLength(1);
		}
	});

	test('two requests sharing one failed refresh each get their own error', async () => {
		const issuer = open({ expiresIn: 30 });
		let down = false;
		const oidc = viaFetch(issuer, async (url, init) => {
			if (!down || !url.endsWith('/token')) return issuer.fetcher(url, init);
			await Bun.sleep(20);
			return new Response(null, { status: 503 });
		});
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
		down = true;
		const request = () =>
			new Request('https://app.test/orders', { headers: { cookie } });
		const errors = await Promise.all(
			[request(), request()].map((r) => thrown(oidc.requireOidcUser(r))),
		);
		expect(errors[0]).not.toBe(errors[1]);
	});
});
