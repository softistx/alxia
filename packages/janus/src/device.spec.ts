import { describe, expect, test } from 'bun:test';
import {
	DEVICE_COOKIE as CORE_DEVICE_COOKIE,
	deviceFromCookieHeader,
} from '@softistx/janus';
import { DEVICE_COOKIE, deviceOf } from './device';

// The peer range reaches back to 0.38.1, which does not export the device
// cookie, so this package keeps its own copy; these specs keep it in step with
// the core one (built against 0.41+).
describe('device cookie agrees with @softistx/janus core', () => {
	test('same default name', () => {
		expect(DEVICE_COOKIE).toBe(CORE_DEVICE_COOKIE);
	});

	for (const header of [
		'janus-device=abc',
		'a=1; janus-device=abc; b=2',
		'janus-device="abc"',
		'janus-device=a%20b',
		'janus-device=%22a%22',
		'janus-device=%E0%A4%A',
		'janus-device=""',
		'janus-device="',
		'janus-device="a',
		'janus-device="a%20b"',
		'janus-device-x=1; janus-device=abc',
		'  janus-device = abc  ;b=2',
		'janus-device=; janus-device=abc',
		'janus-device=',
		'a=1',
		'',
	]) {
		test(`reads ${JSON.stringify(header)} like core`, () => {
			const request = new Request('http://x.test', {
				headers: header === '' ? {} : { cookie: header },
			});
			expect(deviceOf({ request })).toBe(deviceFromCookieHeader(header));
		});
	}

	test('reads a custom name like core', () => {
		const header = 'my-device=abc; janus-device=zzz';
		const request = new Request('http://x.test', {
			headers: { cookie: header },
		});
		expect(deviceOf({ request }, { name: 'my-device' })).toBe(
			deviceFromCookieHeader(header, { name: 'my-device' }),
		);
	});
});
