import { describe, expect, test } from 'bun:test';
import { image, importPeer } from './peer';

describe('the image peer', () => {
	test('is loaded with the subpath', () => {
		expect(typeof image.defineImageSet).toBe('function');
	});

	test('a peer that is not installed says what to add', async () => {
		const specifier = '@softistx/not-installed';
		await expect(
			importPeer(specifier, () => import(specifier)),
		).rejects.toThrow(
			'@softistx/alxia-media/image needs @softistx/not-installed, an optional peer that is not installed: bun add @softistx/not-installed',
		);
	});

	test('a missing import of the peer itself is thrown as it is', async () => {
		const inner = Object.assign(
			new Error("Cannot find package 'some-dependency'"),
			{ code: 'ERR_MODULE_NOT_FOUND' },
		);
		await expect(
			importPeer('@softistx/image', () => Promise.reject(inner)),
		).rejects.toBe(inner);
	});

	test('any other failure is thrown as it is', async () => {
		const failure = new Error('broken');
		await expect(
			importPeer('@softistx/image', () => Promise.reject(failure)),
		).rejects.toBe(failure);
	});
});
