import { describe, expect, test } from 'bun:test';
import { get, INTERNAL, setup, signIn } from '../../test/clavix/setup';

/** The `nonce` of the proof a call carries. */
const nonceOf = (request: Request): unknown =>
	JSON.parse(
		atob(
			(request.headers.get('dpop')?.split('.')[1] ?? '')
				.replace(/-/g, '+')
				.replace(/_/g, '/'),
		),
	).nonce;

describe('relay', () => {
	test('a relay call is signed for the public URL; with no session it is answered 401', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/media/x', { headers: { cookie } });
		const token = await s.clavix.relay.tokenOf(request);
		expect(token).toBeTruthy();
		expect(await s.clavix.relay.tokenOf(get('/media/x'))).toBeNull();

		const seen: Request[] = [];
		const fetch = s.clavix.relay.fetch(async (upstream) => {
			seen.push(upstream);
			return new Response('ok');
		}, request);
		await fetch(
			new Request(`${INTERNAL}/media/x`, {
				headers: { authorization: `Bearer ${token}` },
			}),
		);
		expect(seen[0]?.headers.get('authorization')).toStartWith('DPoP ');
		expect(seen[0]?.headers.get('dpop')).toBeTruthy();

		const refused = await s.clavix.relay.fetch(async () => new Response('no'))(
			new Request(`${INTERNAL}/media/x`, {
				headers: { authorization: `Bearer ${token}` },
			}),
		);
		expect(refused.status).toBe(401);
	});

	test('a live relay finds its user through liveTokenOf, until forget', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/live', { headers: { cookie } });
		const token = (await s.clavix.relay.liveTokenOf(request)) as string;
		const call = () =>
			s.clavix.relay.fetch(async () => new Response('ok'))(
				new Request(`${INTERNAL}/live`, {
					headers: { authorization: `Bearer ${token}` },
				}),
			);
		expect((await call()).status).toBe(200);
		s.clavix.relay.forget(request);
		expect((await call()).status).toBe(401);
	});

	test('a use_dpop_nonce answer is signed again once when the call has no body', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/m', { headers: { cookie } });
		const token = await s.clavix.relay.tokenOf(request);
		let calls = 0;
		const response = await s.clavix.relay.fetch(async (upstream) => {
			calls += 1;
			return calls === 1
				? new Response(null, { status: 401, headers: { 'dpop-nonce': 'n2' } })
				: new Response(upstream.headers.get('dpop') ? 'signed' : 'bare');
		}, request)(
			new Request(`${INTERNAL}/m`, {
				headers: { authorization: `Bearer ${token}` },
			}),
		);
		expect(calls).toBe(2);
		expect(await response.text()).toBe('signed');
	});

	test('the upstream gets a request that never follows a redirect', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/m', { headers: { cookie } });
		const token = await s.clavix.relay.tokenOf(request);
		let redirect: string | undefined;
		await s.clavix.relay.fetch(async (upstream) => {
			redirect = upstream.redirect;
			return new Response('ok');
		}, request)(
			new Request(`${INTERNAL}/m`, {
				headers: { authorization: `Bearer ${token}` },
			}),
		);
		expect(redirect).toBe('manual');
	});

	test('a body of unknown length (a stream) is never sent twice', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/m', { headers: { cookie } });
		const token = await s.clavix.relay.tokenOf(request);
		let calls = 0;
		const response = await s.clavix.relay.fetch(async () => {
			calls += 1;
			return new Response(null, {
				status: 401,
				headers: { 'dpop-nonce': 'n2' },
			});
		}, request)(
			new Request(`${INTERNAL}/m`, {
				method: 'PUT',
				body: 'file',
				headers: { authorization: `Bearer ${token}` },
			}),
		);
		expect(calls).toBe(1);
		expect(response.status).toBe(401);
	});

	test('a small body is sent again once, with the nonce and the same bytes', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/m', { headers: { cookie } });
		const token = await s.clavix.relay.tokenOf(request);
		const seen: { nonce: unknown; body: string }[] = [];
		const response = await s.clavix.relay.fetch(async (upstream) => {
			seen.push({ nonce: nonceOf(upstream), body: await upstream.text() });
			return new Response(null, {
				status: 401,
				headers: { 'dpop-nonce': 'n2' },
			});
		}, request)(
			new Request(`${INTERNAL}/m`, {
				method: 'PUT',
				body: 'file',
				headers: {
					authorization: `Bearer ${token}`,
					'content-length': '4',
				},
			}),
		);
		expect(seen).toEqual([
			{ nonce: undefined, body: 'file' },
			{ nonce: 'n2', body: 'file' },
		]);
		expect(response.status).toBe(401);
	});

	test('the nonce the API sends is kept for the next call', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/m', { headers: { cookie } });
		const token = await s.clavix.relay.tokenOf(request);
		const nonces: unknown[] = [];
		const fetch = s.clavix.relay.fetch(async (upstream) => {
			nonces.push(nonceOf(upstream));
			return new Response('ok', { headers: { 'dpop-nonce': 'n3' } });
		}, request);
		const call = () =>
			fetch(
				new Request(`${INTERNAL}/m`, {
					headers: { authorization: `Bearer ${token}` },
				}),
			);
		await call();
		await call();
		expect(nonces).toEqual([undefined, 'n3']);
	});

	test('two live relays sharing one token refresh it once, and each is forgotten alone', async () => {
		const s = setup({ expiresIn: 30, refuseReusedRefresh: true });
		const { cookie } = await signIn(s);
		const first = get('/live', { headers: { cookie } });
		const second = get('/live', { headers: { cookie } });
		const [a, b] = await Promise.all([
			s.clavix.relay.liveTokenOf(first),
			s.clavix.relay.liveTokenOf(second),
		]);
		expect(a).toBeTruthy();
		expect(a).toBe(b);
		expect(
			s.issuer.state.tokenGrants.filter((grant) => grant === 'refresh_token'),
		).toHaveLength(1);
		const call = () =>
			s.clavix.relay.fetch(async () => new Response('ok'))(
				new Request(`${INTERNAL}/live`, {
					headers: { authorization: `Bearer ${a}` },
				}),
			);
		s.clavix.relay.forget(first);
		expect((await call()).status).toBe(200);
		s.clavix.relay.forget(second);
		expect((await call()).status).toBe(401);
	});
});
