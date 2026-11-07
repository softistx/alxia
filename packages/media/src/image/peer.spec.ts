import { describe, expect, test } from 'bun:test';
import { loadPeer } from './peer';

describe('loadPeer', () => {
	test('loads an installed peer', () => {
		const image = loadPeer<{ defineImageSet: unknown }>('@softistx/image');
		expect(typeof image.defineImageSet).toBe('function');
	});

	test('a peer that is not installed says what to add', () => {
		expect(() => loadPeer('@softistx/not-installed')).toThrow(
			'@alxia/media/image needs @softistx/not-installed, an optional peer that is not installed: bun add @softistx/not-installed',
		);
	});
});
