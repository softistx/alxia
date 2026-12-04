import { describe, expect, test } from 'bun:test';
import { get, setup, signIn } from '../../test/clavix/setup';

describe('refreshed cookies', () => {
	test('a first session read that rotated the tokens hands the rotated cookie back', async () => {
		const s = setup({ expiresIn: 30 });
		const { cookie } = await signIn(s);
		// A 30 s access token is already inside the 60 s refresh skew.
		const request = get('/orders', { headers: { cookie } });
		await s.clavix.userOf(request);
		const set = await s.clavix.refreshedCookies(request);
		expect(set).toHaveLength(1);
		expect(set[0]).toStartWith('__Host-clavix=');
		const response = await s.clavix.withRefreshedCookies(
			request,
			new Response('ok'),
		);
		expect(response.headers.getSetCookie()).toEqual(set);
	});

	test('a request whose cookie is current sets nothing', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/orders', { headers: { cookie } });
		await s.clavix.viewer(request, async () => ({ id: 1 }));
		expect(await s.clavix.refreshedCookies(request)).toEqual([]);
	});
});
