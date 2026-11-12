import { describe, expect, test } from 'bun:test';
import { jsonActions, requireSameSite } from './index';

const form = (headers: Record<string, string> = {}) =>
	new Request('http://ui.test/account', {
		method: 'POST',
		headers: {
			'content-type': 'application/x-www-form-urlencoded',
			...headers,
		},
		body: 'name=a',
	});

const statusOf = (run: () => void) => {
	try {
		run();
		return 200;
	} catch (error) {
		return (error as { init?: { status?: number } }).init?.status;
	}
};

describe('requireSameSite', () => {
	test('lets a same-origin form post through, body untouched', async () => {
		const request = form({ origin: 'http://ui.test' });
		expect(statusOf(() => requireSameSite(request))).toBe(200);
		expect(await request.text()).toBe('name=a');
	});

	test('refuses Origin: null, a foreign origin and a cross-site fetch', () => {
		for (const headers of [
			{ origin: 'null' },
			{ origin: 'https://evil.test' },
			{ 'sec-fetch-site': 'cross-site' },
			{ 'sec-fetch-site': 'same-site' },
		]) {
			expect(statusOf(() => requireSameSite(form(headers)))).toBe(403);
		}
	});

	test('accepts same-origin and none fetch metadata', () => {
		for (const site of ['same-origin', 'none']) {
			expect(
				statusOf(() => requireSameSite(form({ 'sec-fetch-site': site }))),
			).toBe(200);
		}
	});

	test('a request with neither header goes on, as readJson does', () => {
		expect(statusOf(() => requireSameSite(form()))).toBe(200);
	});

	test('defaults to the request own origin (multi-tenant hosts)', () => {
		const tenant = new Request('http://acme.ui.test/account', {
			method: 'POST',
			headers: { origin: 'http://acme.ui.test' },
		});
		expect(statusOf(() => requireSameSite(tenant))).toBe(200);
		const other = new Request('http://acme.ui.test/account', {
			method: 'POST',
			headers: { origin: 'http://globex.ui.test' },
		});
		expect(statusOf(() => requireSameSite(other))).toBe(403);
	});

	test('takes a configured origin, string or getter, or a jsonActions instance', () => {
		const proxied = new Request('http://internal/account', {
			method: 'POST',
			headers: { origin: 'https://app.example.com' },
		});
		expect(statusOf(() => requireSameSite(proxied))).toBe(403);
		const origin = 'https://app.example.com';
		expect(statusOf(() => requireSameSite(proxied, { origin }))).toBe(200);
		expect(
			statusOf(() => requireSameSite(proxied, { origin: () => origin })),
		).toBe(200);
		expect(
			statusOf(() => requireSameSite(proxied, jsonActions({ origin }))),
		).toBe(200);
	});
});
