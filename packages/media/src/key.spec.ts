import { describe, expect, test } from 'bun:test';
import {
	isMediaKey,
	isMediaKindName,
	isMediaSize,
	mediaObjectKey,
	newMediaKey,
} from './key';

describe('keys', () => {
	test('a fresh key is a lower-case UUID, and is valid', () => {
		const key = newMediaKey();
		expect(key).toMatch(/^[0-9a-f-]{36}$/);
		expect(isMediaKey(key)).toBe(true);
		expect(newMediaKey()).not.toBe(key);
	});

	test.each([
		['', 'empty'],
		['../etc/passwd', 'a path'],
		['0F8FAD5B-D9CB-469F-A165-70867728950E', 'upper case'],
		['0f8fad5b-d9cb-469f-a165-70867728950e/thumb', 'a suffix'],
		['0f8fad5bd9cb469fa16570867728950e', 'no dashes'],
		['0f8fad5b-d9cb-469f-a165-70867728950e\n', 'a trailing newline'],
		['https://example.com/a.png', 'a URL'],
	])('refuses %p (%s)', (value) => {
		expect(isMediaKey(value)).toBe(false);
	});

	test('refuses what is not a string', () => {
		expect(isMediaKey(undefined)).toBe(false);
		expect(isMediaKey(12)).toBe(false);
	});

	test('names of kinds and sizes', () => {
		expect(isMediaKindName('question-files')).toBe(true);
		expect(isMediaKindName('Avatars')).toBe(false);
		expect(isMediaKindName('a/b')).toBe(false);
		expect(isMediaKindName('-a')).toBe(false);
		expect(isMediaKindName('1a')).toBe(false);
		expect(isMediaSize('256')).toBe(true);
		expect(isMediaSize('thumb-2x')).toBe(true);
		expect(isMediaSize('../x')).toBe(false);
	});

	test('the bucket key of a file and of a size', () => {
		const key = newMediaKey();
		expect(mediaObjectKey('avatars', key)).toBe(`avatars/${key}`);
		expect(mediaObjectKey('avatars', key, '256')).toBe(`avatars/${key}/256`);
	});
});
