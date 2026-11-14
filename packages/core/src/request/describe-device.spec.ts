import { describe, expect, test } from 'bun:test';
import { describeDevice } from './describe-device';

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
