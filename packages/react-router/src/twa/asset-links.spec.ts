import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import {
	ASSET_LINKS_PATH,
	AssetLinksError,
	assetLinks,
	assetLinksDocument,
} from './asset-links';

const ORIGIN = 'https://app.test';
const UPLOAD = Array.from({ length: 32 }, (_, i) =>
	i.toString(16).padStart(2, '0').toUpperCase(),
).join(':');
const PLAY = Array.from({ length: 32 }, (_, i) =>
	(255 - i).toString(16).toUpperCase().padStart(2, '0'),
).join(':');
const CONFIG = { packageName: 'com.example.app', fingerprints: [UPLOAD, PLAY] };

describe('assetLinksDocument', () => {
	test('builds one handle_all_urls statement with every fingerprint', () => {
		expect(assetLinksDocument(CONFIG)).toEqual([
			{
				relation: ['delegate_permission/common.handle_all_urls'],
				target: {
					namespace: 'android_app',
					package_name: 'com.example.app',
					sha256_cert_fingerprints: [UPLOAD, PLAY],
				},
			},
		]);
	});

	test('drops a repeated fingerprint', () => {
		const document = assetLinksDocument({
			...CONFIG,
			fingerprints: [UPLOAD, UPLOAD],
		});
		expect(document[0].target.sha256_cert_fingerprints).toEqual([UPLOAD]);
	});

	test.each([
		['lowercase', UPLOAD.toLowerCase()],
		['too short', UPLOAD.slice(0, -3)],
		['too long', `${UPLOAD}:00`],
		['no colons', UPLOAD.replaceAll(':', '')],
		['not hex', UPLOAD.replace('00', 'ZZ')],
		['empty', ''],
	])('refuses a fingerprint that is %s', (_name, fingerprint) => {
		expect(() =>
			assetLinksDocument({ ...CONFIG, fingerprints: [fingerprint] }),
		).toThrow(AssetLinksError);
	});

	test('refuses no fingerprint', () => {
		expect(() => assetLinksDocument({ ...CONFIG, fingerprints: [] })).toThrow(
			AssetLinksError,
		);
	});

	test.each(['app', 'com..app', '1com.app', 'com.example.app!', ''])(
		'refuses the package name "%s"',
		(packageName) => {
			expect(() => assetLinksDocument({ ...CONFIG, packageName })).toThrow(
				AssetLinksError,
			);
		},
	);
});

describe('assetLinks', () => {
	test('validates when it is made, not on the first request', () => {
		expect(() => assetLinks({ ...CONFIG, fingerprints: ['nope'] })).toThrow(
			AssetLinksError,
		);
	});

	describe('with a config', () => {
		const app = alxia().use(ASSET_LINKS_PATH, assetLinks(CONFIG));

		test('serves the document as JSON with a cache header', async () => {
			const response = await app.request(`${ORIGIN}${ASSET_LINKS_PATH}`);
			expect(response.status).toBe(200);
			expect(response.headers.get('content-type')).toContain(
				'application/json',
			);
			expect(response.headers.get('cache-control')).toBe(
				'public, max-age=3600',
			);
			expect(await response.json()).toEqual(assetLinksDocument(CONFIG));
		});

		test('answers HEAD without a body', async () => {
			const response = await app.request(`${ORIGIN}${ASSET_LINKS_PATH}`, {
				method: 'HEAD',
			});
			expect(response.status).toBe(200);
			expect(await response.text()).toBe('');
		});

		test('takes a cache policy of its own', async () => {
			const own = alxia().use(
				ASSET_LINKS_PATH,
				assetLinks({ ...CONFIG, cacheControl: 'no-cache' }),
			);
			const response = await own.request(`${ORIGIN}${ASSET_LINKS_PATH}`);
			expect(response.headers.get('cache-control')).toBe('no-cache');
		});

		test('does not answer a path under it', async () => {
			for (const path of [`${ASSET_LINKS_PATH}/x`, `${ASSET_LINKS_PATH}/`]) {
				const response = await app.request(`${ORIGIN}${path}`);
				expect(response.status).toBe(404);
			}
		});

		test('does not answer another method', async () => {
			const response = await app.request(`${ORIGIN}${ASSET_LINKS_PATH}`, {
				method: 'POST',
			});
			expect(response.status).toBe(404);
		});
	});

	describe('with no config', () => {
		const app = alxia().use(ASSET_LINKS_PATH, assetLinks(undefined));

		test('is not served: 404', async () => {
			const response = await app.request(`${ORIGIN}${ASSET_LINKS_PATH}`);
			expect(response.status).toBe(404);
		});
	});
});
