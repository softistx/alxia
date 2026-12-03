import { describe, expect, test } from 'bun:test';
import { createServer } from '@softistx/alxia-react-router';
import { CLIENT } from '../../test/fixture';
import { build, loadBuild } from '../../test/react-router-helpers';
import { ASSET_LINKS_PATH, assetLinks } from './asset-links';

loadBuild();

const FINGERPRINT = Array.from({ length: 32 }, () => 'AB').join(':');
const CONFIG = { packageName: 'com.example.app', fingerprints: [FINGERPRINT] };

describe('assetLinks in createServer({ beforeAll })', () => {
	test('answers before the page and the client files', async () => {
		const app = createServer({
			beforeAll: (fresh) => fresh.use(ASSET_LINKS_PATH, assetLinks(CONFIG)),
		}).create({ build, client: CLIENT });
		const response = await app.request(ASSET_LINKS_PATH);
		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toContain('application/json');
		expect(await response.json()).toHaveLength(1);
	});

	test('with no config the request falls through and nothing is served', async () => {
		const app = createServer({
			beforeAll: (fresh) => fresh.use(ASSET_LINKS_PATH, assetLinks(undefined)),
		}).create({ build, client: CLIENT });
		const response = await app.request(ASSET_LINKS_PATH);
		expect(response.headers.get('content-type') ?? '').not.toContain(
			'application/json',
		);
	});
});
