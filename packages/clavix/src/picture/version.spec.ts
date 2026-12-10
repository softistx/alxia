import { describe, expect, test } from 'bun:test';
import { pictureVersionOf } from './index';

const VERSION = /^\d{1,10}$/;

describe('pictureVersionOf', () => {
	test('no picture gives null', () => {
		expect(pictureVersionOf(null)).toBeNull();
		expect(pictureVersionOf(undefined)).toBeNull();
	});

	test('is stable for one URL', () => {
		const url = 'https://acme.clavix.example/avatars/a.png';
		expect(pictureVersionOf(url)).toBe(pictureVersionOf(url));
	});

	test('differs for different URLs', () => {
		const a = pictureVersionOf('https://acme.clavix.example/avatars/a.png');
		const b = pictureVersionOf('https://acme.clavix.example/avatars/b.png');
		expect(a).not.toBe(b);
	});

	test('matches the known FNV-1a vectors', () => {
		expect(pictureVersionOf('')).toBe('2166136261');
		expect(pictureVersionOf('a')).toBe('3826002220');
		expect(pictureVersionOf('foobar')).toBe('3214735720');
	});

	test('fits the version check of the picture route', () => {
		for (const url of [
			'',
			'é',
			'https://x.example/p.png?v=2',
			'a'.repeat(5000),
		]) {
			expect(pictureVersionOf(url)).toMatch(VERSION);
		}
	});

	test('the picture route accepts the value as `v`', async () => {
		const { clavixPictureHandler } = await import('./index');
		const url = 'https://acme.clavix.example/avatars/a.png';
		const handler = clavixPictureHandler({
			issuer: 'https://acme.clavix.example',
			machine: {
				user: async () =>
					({ picture: url }) as Awaited<
						ReturnType<
							Parameters<typeof clavixPictureHandler>[0]['machine']['user']
						>
					>,
			},
			authorize: () => true,
			fetch: Object.assign(
				async () =>
					new Response(new Uint8Array([1]), {
						headers: { 'content-type': 'image/png' },
					}),
				{ preconnect: () => {} },
			),
		});
		const response = await handler(
			new Request(
				`https://api.example/media/accounts/u1/picture?v=${pictureVersionOf(url)}`,
			),
			'u1',
		);
		expect(response.status).toBe(200);
	});
});
