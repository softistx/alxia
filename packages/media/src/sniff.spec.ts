import { describe, expect, test } from 'bun:test';
import { canSniff, MEDIA_SIGNATURES, sniffs } from './sniff';

const bytes = (...values: (number | string)[]) =>
	Uint8Array.from(
		values.flatMap((v) =>
			typeof v === 'string' ? [...v].map((c) => c.charCodeAt(0)) : [v],
		),
	);

describe('sniffs', () => {
	test.each([
		['image/png', bytes(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a)],
		['image/jpeg', bytes(0xff, 0xd8, 0xff, 0xe0)],
		['image/gif', bytes('GIF89a')],
		['image/webp', bytes('RIFF', 0, 0, 0, 0, 'WEBP')],
		['application/pdf', bytes('%PDF-1.4')],
		['audio/mpeg', bytes('ID3', 4)],
		['audio/mpeg', bytes(0xff, 0xfb, 0x90)],
		['audio/ogg', bytes('OggS')],
		['audio/wav', bytes('RIFF', 0, 0, 0, 0, 'WAVE')],
		['video/mp4', bytes(0, 0, 0, 0x18, 'ftypmp42')],
		['video/webm', bytes(0x1a, 0x45, 0xdf, 0xa3)],
	])('%s', (type, head) => {
		expect(sniffs(type, head)).toBe(true);
	});

	test('a page is not an image', () => {
		const html = bytes('<!doctype html><script>alert(1)</script>');
		for (const type of Object.keys(MEDIA_SIGNATURES)) {
			expect(sniffs(type, html)).toBe(false);
		}
	});

	test('a PNG is not a JPEG, and a short head matches nothing', () => {
		expect(
			sniffs('image/jpeg', bytes(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a)),
		).toBe(false);
		expect(sniffs('image/png', bytes(0x89, 'PN'))).toBe(false);
		expect(sniffs('image/png', new Uint8Array())).toBe(false);
	});

	test('a type with no signature is never sniffed true', () => {
		expect(canSniff('text/x-unknown')).toBe(false);
		expect(sniffs('text/x-unknown', bytes('anything'))).toBe(false);
		expect(sniffs('constructor', bytes('anything'))).toBe(false);
	});
});
