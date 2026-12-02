import { describe, expect, test } from 'bun:test';
import { get, setup, signIn } from '../../test/clavix/setup';
import { APP, ISSUER } from '../../test/oidc/fake-issuer';

describe('landing', () => {
	const redirected = async (promise: Promise<unknown>) =>
		(await promise.then(
			() => undefined,
			(error: unknown) => error,
		)) as Response;

	test('provider-only: nothing to say is a document redirect to the start route, next kept', async () => {
		const { clavix } = setup();
		const response = await redirected(
			clavix.landing(get('/sign-in?next=/orders%3Fa%3D1')),
		);
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe(
			`/auth/clavix?next=${encodeURIComponent('/orders?a=1')}`,
		);
		expect(response.headers.get('x-remix-reload-document')).toBe('true');
	});

	test('no next gives the bare start route; an unsafe next is dropped', async () => {
		const { clavix } = setup();
		expect(
			(await redirected(clavix.landing(get('/sign-in')))).headers.get(
				'location',
			),
		).toBe('/auth/clavix');
		expect(
			(
				await redirected(clavix.landing(get('/sign-in?next=//evil.test')))
			).headers.get('location'),
		).toBe('/auth/clavix');
	});

	test('a refusal keeps the page, with its notice and reference', async () => {
		const { clavix } = setup();
		const landing = await clavix.landing(
			get('/sign-in?clavix-error=generic&ref=ABCD-2345&next=/x'),
		);
		expect(landing.notice).toEqual({ kind: 'generic', reference: 'ABCD-2345' });
		expect(landing.startHref).toBe('/auth/clavix?next=%2Fx');
		expect(landing.endSessionUrl).toBeNull();
	});

	test('an ended session keeps the page', async () => {
		const { clavix } = setup();
		const landing = await clavix.landing(get('/sign-in?expired=1&next=/x'));
		expect(landing.notice).toEqual({ kind: 'session-expired' });
	});

	test('other methods keep the page, and so do the app’s own speaking parameters', async () => {
		const { clavix } = setup();
		const other = await clavix.landing(get('/sign-in'), { otherMethods: true });
		expect(other.notice).toBeNull();
		expect(other.startHref).toBe('/auth/clavix');
		const spent = await clavix.landing(get('/sign-in?spent=1'), {
			speakingParams: ['spent'],
		});
		expect(spent.notice).toBeNull();
	});

	test('the signed-out cookie becomes ?signed-out=1 and is cleared', async () => {
		const { clavix } = setup();
		const response = await redirected(
			clavix.landing(
				get('/sign-in?next=/x', {
					headers: { cookie: '__Host-clavix_signed_out=1' },
				}),
			),
		);
		expect(response.headers.get('location')).toBe(
			`/sign-in?signed-out=1&next=${encodeURIComponent('/x')}`,
		);
		expect(response.headers.getSetCookie().join(';')).toContain(
			'__Host-clavix_signed_out=; Max-Age=0',
		);
	});

	test('the signed-out page offers the issuer’s end-session', async () => {
		const { clavix } = setup();
		const landing = await clavix.landing(get('/sign-in?signed-out=1'));
		expect(landing.notice).toEqual({ kind: 'signed-out' });
		const url = new URL(landing.endSessionUrl as string);
		expect(url.origin + url.pathname).toBe(`${ISSUER}/end-session`);
		expect(url.searchParams.get('client_id')).toBe('app');
		expect(url.searchParams.get('post_logout_redirect_uri')).toBe(
			`${APP}/sign-in`,
		);
	});

	test('a dead cookie is cleared on the page that stays', async () => {
		const { clavix } = setup();
		const landing = await clavix.landing(
			get('/sign-in?expired=1', {
				headers: { cookie: '__Host-clavix=garbage' },
			}),
		);
		expect(landing.headers.getSetCookie().join(';')).toContain(
			'__Host-clavix=; Max-Age=0',
		);
	});

	test('a signed-in visitor goes to next', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const response = await redirected(
			s.clavix.landing(get('/sign-in?next=/orders', { headers: { cookie } })),
		);
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('/orders');
	});
});
