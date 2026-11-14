import { describe, expect, test } from 'bun:test';
import {
	boundConsentRequest,
	CONSENT_COOKIE,
	CONSENT_COOKIE_PLAIN,
	CONSENT_PATH,
	CONSENT_REQUEST_HEADER,
	consentBindingCookie,
	consentBindingOf,
	consentCookieName,
	consentRequestOf,
} from './binding';

const redirect = (location: string | null, status = 302) =>
	new Response(null, {
		status,
		headers: location === null ? {} : { location },
	});

describe('names', () => {
	test('__Host- over HTTPS, a plain name over plain HTTP', () => {
		expect(consentCookieName(true)).toBe(CONSENT_COOKIE);
		expect(consentCookieName(false)).toBe(CONSENT_COOKIE_PLAIN);
		expect(CONSENT_COOKIE.startsWith('__Host-')).toBe(true);
		expect(CONSENT_PATH).toBe('/oauth/consent');
		expect(CONSENT_REQUEST_HEADER).toBe('x-alxia-oauth-request');
	});
});

describe('consentRequestOf', () => {
	const origin = 'https://app.example';
	test('a redirect to the app’s own consent page names the request', () => {
		expect(
			consentRequestOf(redirect('/oauth/consent?request_id=r-1'), origin),
		).toBe('r-1');
		expect(
			consentRequestOf(
				redirect('https://app.example/oauth/consent?request_id=r1'),
				origin,
			),
		).toBe('r1');
	});
	test('a foreign origin never counts, even on the consent path', () => {
		for (const location of [
			'https://evil.example/oauth/consent?request_id=r1',
			'//evil.example/oauth/consent?request_id=r1',
			'http://app.example/oauth/consent?request_id=r1',
			'https://app.example.evil.test/oauth/consent?request_id=r1',
		]) {
			expect(consentRequestOf(redirect(location), origin)).toBeUndefined();
		}
	});
	test('another path, no id, an odd id, no redirect: nothing', () => {
		for (const response of [
			redirect('/oauth/other?request_id=r1'),
			redirect('/oauth/consent/x?request_id=r1'),
			redirect('/oauth/consent'),
			redirect('/oauth/consent?request_id='),
			redirect('/oauth/consent?request_id=a;b'),
			redirect(`/oauth/consent?request_id=${'x'.repeat(201)}`),
			redirect(null),
			redirect('http://[bad', 302),
			redirect('/oauth/consent?request_id=r1', 200),
			redirect('/oauth/consent?request_id=r1', 400),
		]) {
			expect(consentRequestOf(response, origin)).toBeUndefined();
		}
	});
	test('a custom path', () => {
		expect(
			consentRequestOf(redirect('/consent?request_id=r1'), origin, '/consent'),
		).toBe('r1');
		expect(
			consentRequestOf(
				redirect('/oauth/consent?request_id=r1'),
				origin,
				'/consent',
			),
		).toBeUndefined();
	});
});

describe('consentBindingCookie', () => {
	test('httpOnly, SameSite=Lax, Path=/, an hour; Secure over HTTPS', () => {
		const secure = consentBindingCookie('r1', true);
		expect(secure).toContain(`${CONSENT_COOKIE}=r1`);
		for (const part of [
			'Path=/',
			'HttpOnly',
			'SameSite=Lax',
			'Max-Age=3600',
			'Secure',
		]) {
			expect(secure).toContain(part);
		}
		expect(secure).not.toContain('Domain');
		const plain = consentBindingCookie('r1', false);
		expect(plain.startsWith(`${CONSENT_COOKIE_PLAIN}=r1`)).toBe(true);
		expect(plain).not.toContain('Secure');
	});
});

describe('boundConsentRequest', () => {
	const withCookie = (cookie?: string) =>
		new Request('https://app.example/oauth/consent', {
			headers: cookie === undefined ? {} : { cookie },
		});
	test('reads the name of the request’s scheme', () => {
		expect(boundConsentRequest(withCookie(`a=b; ${CONSENT_COOKIE}=r1`))).toBe(
			'r1',
		);
		const http = new Request('http://localhost/oauth/consent', {
			headers: { cookie: `${CONSENT_COOKIE_PLAIN}=r2` },
		});
		expect(boundConsentRequest(http)).toBe('r2');
	});
	test('over HTTPS only the __Host- cookie counts, over HTTP only the plain one', () => {
		const https = (cookie: string) =>
			new Request('https://app.example/oauth/consent', { headers: { cookie } });
		expect(
			boundConsentRequest(https(`${CONSENT_COOKIE_PLAIN}=evil`)),
		).toBeUndefined();
		expect(
			boundConsentRequest(
				https(`${CONSENT_COOKIE_PLAIN}=evil; ${CONSENT_COOKIE}=r1`),
			),
		).toBe('r1');
		expect(boundConsentRequest(withCookie(`${CONSENT_COOKIE}=r1`))).toBe('r1');
	});
	test('with an origin, its scheme picks the name, whatever scheme the request carries', () => {
		const http = (cookie: string) =>
			new Request('http://app.example/oauth/consent', { headers: { cookie } });
		expect(
			boundConsentRequest(http(`${CONSENT_COOKIE}=r1`), 'https://app.example'),
		).toBe('r1');
		expect(
			boundConsentRequest(
				http(`${CONSENT_COOKIE_PLAIN}=evil`),
				'https://app.example',
			),
		).toBeUndefined();
		const https = new Request('https://app.example/oauth/consent', {
			headers: { cookie: `${CONSENT_COOKIE_PLAIN}=r2` },
		});
		expect(boundConsentRequest(https, 'http://localhost:3000')).toBe('r2');
	});
	test('none, empty or odd: undefined', () => {
		expect(boundConsentRequest(withCookie())).toBeUndefined();
		expect(
			boundConsentRequest(withCookie(`${CONSENT_COOKIE}=`)),
		).toBeUndefined();
		expect(
			boundConsentRequest(withCookie(`${CONSENT_COOKIE}=a b`)),
		).toBeUndefined();
	});
	test('consentBindingOf carries the id in the header, or nothing', () => {
		expect(consentBindingOf(withCookie(`${CONSENT_COOKIE}=r1`))).toEqual({
			requestId: 'r1',
			headers: { [CONSENT_REQUEST_HEADER]: 'r1' },
		});
		expect(consentBindingOf(withCookie(), 'x-own')).toEqual({
			requestId: undefined,
			headers: {},
		});
		expect(
			consentBindingOf(withCookie(`${CONSENT_COOKIE}=r1`), 'x-own').headers,
		).toEqual({
			'x-own': 'r1',
		});
	});
});
