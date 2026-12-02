import { describe, expect, test } from 'bun:test';
import { get, INTERNAL, setup, signIn } from '../../test/clavix/setup';
import { API } from '../../test/oidc/fake-issuer';
import { ClavixOriginError, isApiUrl } from './api-url';

const urls = { publicBase: API, internalBase: INTERNAL };

describe('isApiUrl', () => {
	test.each([
		[`${API}/graphql`],
		[`${API}`],
		[`${API}/graphql?a=1`],
		[`${INTERNAL}/graphql`],
		[`${INTERNAL}/media/x`],
	])('allows %s', (url) => {
		expect(isApiUrl(url, urls)).toBe(true);
	});

	test.each([
		['a foreign host', 'https://evil.example/graphql'],
		['a lookalike suffix', `${API}.evil.example/graphql`],
		['a lookalike prefix', 'https://evil-api.test/graphql'],
		['a userinfo @', 'https://api.test@evil.example/graphql'],
		['credentials on the right host', 'https://u:p@api.test/graphql'],
		['another port', 'https://api.test:8443/graphql'],
		['another scheme', 'http://api.test/graphql'],
		['a backslash host trick', 'https://evil.example\\@api.test/graphql'],
		['not a URL', '/graphql'],
	])('refuses %s', (_name, url) => {
		expect(isApiUrl(url, urls)).toBe(false);
	});

	test('a path prefix of the address is kept', () => {
		const prefixed = {
			publicBase: 'https://gw.test/api',
			internalBase: 'https://gw.test/api',
		};
		expect(isApiUrl('https://gw.test/api/graphql', prefixed)).toBe(true);
		expect(isApiUrl('https://gw.test/apix/graphql', prefixed)).toBe(false);
		expect(isApiUrl('https://gw.test/other', prefixed)).toBe(false);
	});
});

describe('the token stays on the API', () => {
	test('sendOf signs for both addresses', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const send = s.clavix.sendOf(get('/', { headers: { cookie } }));
		expect((await send(s.clavix.apiUrl())).status).toBe(200);
		expect((await send(`${INTERNAL}/graphql`)).status).toBe(200);
	});

	test('sendOf refuses a foreign origin before signing anything', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const calls = s.issuer.state.resource.length;
		const send = s.clavix.sendOf(get('/', { headers: { cookie } }));
		for (const url of [
			'https://evil.example/graphql',
			'https://api.test@evil.example/graphql',
			`${API}.evil.example/graphql`,
		]) {
			const error = await send(url).catch((e: unknown) => e);
			expect(error).toBeInstanceOf(ClavixOriginError);
			expect((error as Error).message).not.toContain('graphql');
		}
		expect(s.issuer.state.resource.length).toBe(calls);
		expect(s.reached).toEqual([]);
	});

	test('relay.fetch refuses a foreign origin and never sends the token', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/m', { headers: { cookie } });
		const token = await s.clavix.relay.tokenOf(request);
		let sent = 0;
		const relay = s.clavix.relay.fetch(async () => {
			sent += 1;
			return new Response('ok');
		}, request);
		const error = await relay(
			new Request('https://evil.example/m', {
				headers: { authorization: `Bearer ${token}` },
			}),
		).catch((e: unknown) => e);
		expect(error).toBeInstanceOf(ClavixOriginError);
		expect(sent).toBe(0);
	});
});
