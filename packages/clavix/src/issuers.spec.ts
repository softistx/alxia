import { describe, expect, test } from 'bun:test';
import { listIssuers, normaliseDomain, resolveIssuer } from './issuers';

const rules = {
	domain: normaliseDomain('Clavix.Example.'),
	listed: listIssuers({ 'https://id.acme.test': 'acme' }),
};

describe('resolveIssuer', () => {
	test('a pattern issuer gives its slug', () => {
		expect(resolveIssuer(rules, 'https://acme.clavix.example')).toEqual({
			tenant: 'acme',
		});
		expect(resolveIssuer(rules, 'https://a-1.clavix.example')).toEqual({
			tenant: 'a-1',
		});
	});

	test('a listed issuer gives its mapped tenant', () => {
		expect(resolveIssuer(rules, 'https://id.acme.test')).toEqual({
			tenant: 'acme',
		});
	});

	test('a listed issuer without a tenant is allowed with none', () => {
		const list = { domain: undefined, listed: listIssuers(['https://x.test']) };
		expect(resolveIssuer(list, 'https://x.test')).toEqual({
			tenant: undefined,
		});
	});

	test.each([
		'http://acme.clavix.example',
		'https://acme.clavix.example/',
		'https://acme.clavix.example:443',
		'https://acme.clavix.example:8443',
		'https://acme.clavix.example/path',
		'https://acme.clavix.example?x=1',
		'https://acme.clavix.example#f',
		'https://user@acme.clavix.example',
		'https://acme.clavix.example.',
		'https://ACME.clavix.example',
		'https://acme.CLAVIX.example',
		'https://a.b.clavix.example',
		'https://clavix.example',
		'https://.clavix.example',
		'https://acme.clavix.example.evil.test',
		'https://acme.clavix.examplee',
		'https://acme-clavix.example',
		'https://acmeclavix.example',
		'https://xn--acme-9ua.clavix.example',
		'https://xn--e1afmkfd.clavix.example',
		'https://аcme.clavix.example',
		'https://-acme.clavix.example',
		'https://acme .clavix.example',
		'https://acme.clavix.example\\@evil.test',
		'https://evil.test/.clavix.example',
		'',
	])('refuses %j', (issuer) => {
		expect(resolveIssuer(rules, issuer)).toBeUndefined();
	});

	test('a listed issuer is compared byte for byte', () => {
		expect(resolveIssuer(rules, 'https://id.acme.test/')).toBeUndefined();
		expect(resolveIssuer(rules, 'https://ID.acme.test')).toBeUndefined();
	});
});

describe('options', () => {
	test.each([
		'',
		'example',
		'a..b',
		'ex ample.com',
		'bücher.example',
		'xn--a.example',
	])('domain %j is refused', (domain) => {
		expect(() => normaliseDomain(domain)).toThrow(TypeError);
	});

	test('a listed issuer must be https, or http on this machine', () => {
		expect(() => listIssuers(['http://idp.test'])).toThrow(TypeError);
		expect(() => listIssuers(['nope'])).toThrow(TypeError);
		expect(() => listIssuers({ 'https://x.test': '' })).toThrow(TypeError);
		expect(listIssuers(['http://127.0.0.1:3000']).size).toBe(1);
	});
});
