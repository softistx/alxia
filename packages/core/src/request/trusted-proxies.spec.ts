import { expect, test } from 'bun:test';
import { cloudflareRanges } from './cloudflare-ranges';
import { parseTrustedProxies } from './trusted-proxies';

test('an unset or blank list declares no proxy', () => {
	expect(parseTrustedProxies(undefined)).toEqual([]);
	expect(parseTrustedProxies('')).toEqual([]);
	expect(parseTrustedProxies('   ')).toEqual([]);
});

test('entries are trimmed, IPv4 and IPv6, ranges and addresses', () => {
	expect(
		parseTrustedProxies(' 10.0.0.0/8 , 172.16.0.1,fd00::/8 ,2001:db8::1'),
	).toEqual(['10.0.0.0/8', '172.16.0.1', 'fd00::/8', '2001:db8::1']);
});

test('the keyword cloudflare, in any case, expands in place to the ranges', () => {
	expect(parseTrustedProxies('cloudflare, 172.16.0.0/12')).toEqual([
		...cloudflareRanges,
		'172.16.0.0/12',
	]);
	expect(parseTrustedProxies('10.0.0.0/8,Cloudflare')).toEqual([
		'10.0.0.0/8',
		...cloudflareRanges,
	]);
	expect(parseTrustedProxies('CLOUDFLARE')).toEqual([...cloudflareRanges]);
});

test('the result is a copy: the frozen list is not handed out', () => {
	expect(Object.isFrozen(parseTrustedProxies('cloudflare'))).toBe(false);
});

test('an empty entry throws, naming its position', () => {
	expect(() => parseTrustedProxies('10.0.0.0/8,,172.16.0.0/12')).toThrow(
		'parseTrustedProxies: entry 2 is empty',
	);
	expect(() => parseTrustedProxies('10.0.0.0/8,')).toThrow('entry 2 is empty');
});

test('an invalid entry throws, naming it', () => {
	for (const bad of [
		'not-a-range',
		'10.0.0.0/33',
		'10.0.0.256',
		'fd00::/129',
		'10.0.0.0/8/1',
		'cloudflare2',
	])
		expect(() => parseTrustedProxies(`172.16.0.1,${bad}`)).toThrow(
			`"${bad}" is not an IP address, a CIDR range or the keyword cloudflare`,
		);
});

test('an entry that would trust every address throws', () => {
	for (const all of [
		'0.0.0.0/0',
		'::/0',
		'10.0.0.0/0',
		'0.0.0.0/00',
		'0:0:0:0:0:0:0:0/0',
		'::ffff:0:0/96',
		'::ffff:10.0.0.0/96',
		'::ffff:a00:0/96',
		'0:0:0:0:0:ffff:0:0/96',
		'::ffff:0000:0000/96',
		'::ffff:00:0/96',
	])
		expect(() => parseTrustedProxies(all)).toThrow(
			`"${all}" would trust every address`,
		);
});

test('a range that keeps some bits is not refused', () => {
	expect(parseTrustedProxies('::ffff:10.0.0.0/104,::/1,10.0.0.0/8')).toEqual([
		'::ffff:10.0.0.0/104',
		'::/1',
		'10.0.0.0/8',
	]);
});

test('an entry with a port throws, naming it', () => {
	for (const bad of ['10.0.0.1:8080', '[::1]:80'])
		expect(() => parseTrustedProxies(bad)).toThrow(`"${bad}" has a port`);
});

test('whitespace inside an entry throws, so a port cannot hide behind a space', () => {
	for (const bad of ['10.0.0.1:80 /100', '10.0.0.0 /8', '10.0.0.0/ 8'])
		expect(() => parseTrustedProxies(`172.16.0.1, ${bad}`)).toThrow(
			`"${bad}" contains a space`,
		);
});

test('a prefix written with a leading zero counts as the same number', () => {
	// IPv4 base: 96 is past 32 bits, refused as invalid by parseCidr.
	expect(() => parseTrustedProxies('10.0.0.0/096')).toThrow(
		'"10.0.0.0/096" is not an IP address',
	);
	// Mapped base: /096 is /96, which keeps no IPv4 bit, refused like /96.
	expect(() => parseTrustedProxies('::ffff:10.0.0.0/096')).toThrow(
		'would trust every address',
	);
});
