import { describe, expect, test } from 'bun:test';
import { servedType } from './headers';
import { defineMediaKind } from './kind';

const any = defineMediaKind({
	name: 'files',
	accept: '*',
	maxBytes: 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
});

describe('servedType of a kind that accepts any type', () => {
	test.each([
		'image/png',
		'audio/mpeg',
		'video/mp4',
		'application/pdf',
		'text/plain',
	])('%s is served as stored', (type) => {
		expect(servedType(any as never, type)).toEqual({ type, known: true });
	});

	test.each([
		'application/zip',
		'text/html',
		'image/svg+xml',
		'image/svg',
		'image/x+xml',
		'image/vnd.foo+xml',
		'video/x+xml',
		'audio/x+xml',
		'image/svg+xml; charset=utf-8',
		'IMAGE/SVG+XML',
		'TEXT/HTML; charset=utf-8',
		'text/html; charset=utf-8',
		'application/javascript',
		undefined,
		'',
		'application/octet-stream',
	])('%s is a download', (type) => {
		expect(servedType(any as never, type)).toEqual({
			type: 'application/octet-stream',
			known: false,
		});
	});
});
