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
		['video/quicktime', bytes(0, 0, 0, 0x14, 'ftypqt  ', 0, 0, 0, 0)],
		['audio/aac', bytes(0xff, 0xf1, 0x50, 0x80)],
		['audio/aac', bytes(0xff, 0xf9, 0x50, 0x80)],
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

	describe('video/quicktime', () => {
		test('an MP4 or AVIF brand is not QuickTime', () => {
			expect(sniffs('video/quicktime', bytes(0, 0, 0, 0x18, 'ftypmp42'))).toBe(
				false,
			);
			expect(sniffs('video/quicktime', bytes(0, 0, 0, 0x18, 'ftypavif'))).toBe(
				false,
			);
		});
		test('a QuickTime brand is not AVIF', () => {
			expect(sniffs('image/avif', bytes(0, 0, 0, 0x14, 'ftypqt  '))).toBe(
				false,
			);
		});
		test('spoofed or truncated bytes are refused', () => {
			expect(sniffs('video/quicktime', bytes('ftypqt  '))).toBe(false);
			expect(sniffs('video/quicktime', bytes(0, 0, 0, 0x14, 'ftypqt'))).toBe(
				false,
			);
			expect(sniffs('video/quicktime', bytes(0, 0, 0, 0x14, 'moovqt  '))).toBe(
				false,
			);
			expect(sniffs('video/quicktime', bytes('<html>ftypqt  '))).toBe(false);
			expect(sniffs('video/quicktime', new Uint8Array())).toBe(false);
		});
	});

	describe('audio/aac', () => {
		test('an MP3 frame is not ADTS', () => {
			expect(sniffs('audio/aac', bytes(0xff, 0xfb, 0x90))).toBe(false);
			expect(sniffs('audio/aac', bytes(0xff, 0xfa, 0x90))).toBe(false);
			expect(sniffs('audio/aac', bytes('ID3', 4))).toBe(false);
		});
		test('an ADTS frame is not an MP4', () => {
			expect(sniffs('video/mp4', bytes(0xff, 0xf1, 0x50, 0x80))).toBe(false);
		});
		test('spoofed or truncated bytes are refused', () => {
			expect(sniffs('audio/aac', bytes(0xff))).toBe(false);
			expect(sniffs('audio/aac', bytes(0xff, 0xe1))).toBe(false);
			expect(sniffs('audio/aac', bytes(0xff, 0xf3))).toBe(false);
			expect(sniffs('audio/aac', bytes(0xfe, 0xf1))).toBe(false);
			expect(sniffs('audio/aac', new Uint8Array())).toBe(false);
		});
	});
});
