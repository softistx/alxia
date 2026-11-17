import { describe, expect, test } from 'bun:test';
import { describeDevice, deviceKind, parseDevice } from './describe-device';

const CASES: ReadonlyArray<readonly [string, string | null, string | null]> = [
	[
		'Safari on macOS',
		'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15',
		'Safari on macOS',
	],
	[
		'Chrome on macOS',
		'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
		'Chrome on macOS',
	],
	[
		'Chrome on iOS',
		'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) CriOS/120.0 Mobile Safari/604.1',
		'Chrome on iOS',
	],
	[
		'Firefox on iOS',
		'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) FxiOS/120.0 Mobile/15E148 Safari/605.1.15',
		'Firefox on iOS',
	],
	[
		'Safari on iOS (iPod)',
		'Mozilla/5.0 (iPod touch; CPU iPhone OS 16_0 like Mac OS X) Version/16.0 Mobile Safari/604.1',
		'Safari on iOS',
	],
	[
		'Edge on Windows',
		'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 Edg/120.0',
		'Edge on Windows',
	],
	[
		'Opera on Windows',
		'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 OPR/105.0',
		'Opera on Windows',
	],
	[
		'Firefox on Windows',
		'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
		'Firefox on Windows',
	],
	[
		'Chrome on Android (not Linux)',
		'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
		'Chrome on Android',
	],
	[
		'Chrome on ChromeOS',
		'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/120.0 Safari/537.36',
		'Chrome on ChromeOS',
	],
	[
		'Firefox on Linux',
		'Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0',
		'Firefox on Linux',
	],
	['browser alone', 'Chrome/120.0', 'Chrome'],
	['system alone', 'Mozilla/5.0 (Windows NT 10.0)', 'Windows'],
	['empty agent', '', null],
	['blank agent', '   ', null],
	['null agent', null, null],
	[
		'unknown agent: its first 40 characters',
		'curl/8.4.0 with a very long description that goes on and on',
		'curl/8.4.0 with a very long description ',
	],
	['short unknown agent kept whole', 'curl/8.4.0', 'curl/8.4.0'],
];

describe('describeDevice', () => {
	test.each(CASES)('%s', (_name, ua, expected) => {
		expect(describeDevice(ua)).toBe(expected);
	});

	test('the fallback is exactly 40 characters', () => {
		expect(describeDevice('x'.repeat(100))?.length).toBe(40);
	});
});

const MAC =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36';
const IPHONE =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
const IPAD =
	'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
const ANDROID_PHONE =
	'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
const ANDROID_TABLET =
	'Mozilla/5.0 (Linux; Android 14; Pixel Tablet) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';

describe('describeDevice options', () => {
	test('the default output is unchanged without options', () => {
		expect(describeDevice(MAC)).toBe('Chrome on macOS');
		expect(describeDevice(MAC, {})).toBe('Chrome on macOS');
	});

	test('a separator replaces the English " on "', () => {
		expect(describeDevice(MAC, { separator: ' sur ' })).toBe(
			'Chrome sur macOS',
		);
		expect(describeDevice(MAC, { separator: ' · ' })).toBe('Chrome · macOS');
	});

	test('the separator leaves a lone browser or system alone', () => {
		expect(describeDevice('Chrome/120.0', { separator: ' sur ' })).toBe(
			'Chrome',
		);
	});

	test('a fallback replaces the raw string of an unknown agent', () => {
		expect(describeDevice('curl/8.4.0', { fallback: 'Unknown device' })).toBe(
			'Unknown device',
		);
		expect(describeDevice(MAC, { fallback: 'Unknown device' })).toBe(
			'Chrome on macOS',
		);
	});

	test('a fallback does not turn a blank agent into text', () => {
		expect(describeDevice('  ', { fallback: 'Unknown device' })).toBeNull();
		expect(describeDevice(null, { fallback: 'Unknown device' })).toBeNull();
	});
});

describe('deviceKind and parseDevice', () => {
	test.each([
		['iPhone', IPHONE, 'phone'],
		['iPad', IPAD, 'tablet'],
		['Android phone', ANDROID_PHONE, 'phone'],
		['Android tablet (no Mobile token)', ANDROID_TABLET, 'tablet'],
		['Mac', MAC, 'computer'],
		[
			'Windows',
			'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36',
			'computer',
		],
	] as const)('%s is a %s', (_name, ua, kind) => {
		expect(deviceKind(ua)).toBe(kind);
	});

	test('no kind for a blank or unknown agent', () => {
		expect(deviceKind(null)).toBeNull();
		expect(deviceKind('  ')).toBeNull();
		expect(deviceKind('curl/8.4.0')).toBeNull();
	});

	test('parseDevice returns the parts', () => {
		expect(parseDevice(IPHONE)).toEqual({
			browser: 'Safari',
			system: 'iOS',
			kind: 'phone',
		});
		expect(parseDevice('Chrome/120.0')).toEqual({
			browser: 'Chrome',
			system: undefined,
			kind: null,
		});
		expect(parseDevice('curl/8.4.0')).toBeNull();
		expect(parseDevice(null)).toBeNull();
	});
});
