import { describe, expect, test } from 'bun:test';
import { createVersions } from './versions';

describe('createVersions', () => {
	test('accepts the first sight of a key', () => {
		expect(createVersions().accept('a', 1)).toBe(true);
	});

	test('drops a version lower than the highest seen for its key', () => {
		const versions = createVersions();
		versions.accept('a', 5);
		expect(versions.accept('a', 4)).toBe(false);
	});

	test('accepts an equal or higher version', () => {
		const versions = createVersions();
		versions.accept('a', 5);
		expect(versions.accept('a', 5)).toBe(true);
		expect(versions.accept('a', 6)).toBe(true);
		expect(versions.accept('a', 5)).toBe(false);
	});

	test('keeps each key apart', () => {
		const versions = createVersions();
		versions.accept('a', 9);
		expect(versions.accept('b', 1)).toBe(true);
	});
});
