import { afterAll, describe, expect, test } from 'bun:test';
import { alxia, health } from '@softistx/alxia';
import { issuerServer, testKey } from '../test/issuer';
import { clavix } from './clavix';

const AUD = 'https://api.test';
const key = await testKey('k1');
const tenantKeys = new Map<string, object[]>();
const { server, issuerOf } = issuerServer(tenantKeys);
afterAll(() => void server.stop(true));
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const appOf = (auth: ReturnType<typeof clavix>) =>
	alxia().plugin(health({ checks: { clavix: auth.ready }, cache: 0 }));

describe('ready', () => {
	test('503 until the warm issuer has keys, 200 once it has', async () => {
		tenantKeys.delete('acme');
		const auth = clavix({
			issuers: { [issuerOf('acme')]: 'acme' },
			audience: AUD,
			warm: [issuerOf('acme')],
			refetchMs: 0,
		});
		const app = appOf(auth);
		expect((await app.request('/ready')).status).toBe(503);
		tenantKeys.set('acme', [key.jwk]);
		expect((await app.request('/ready')).status).toBe(200);
	});

	test('503 again once the issuer is gone past staleMs', async () => {
		tenantKeys.set('acme', [key.jwk]);
		const auth = clavix({
			issuers: { [issuerOf('acme')]: 'acme' },
			audience: AUD,
			warm: [issuerOf('acme')],
			cacheMs: 100,
			staleMs: 100,
			refetchMs: 0,
		});
		const app = appOf(auth);
		expect((await app.request('/ready')).status).toBe(200);
		tenantKeys.delete('acme');
		await sleep(110);
		expect((await app.request('/ready')).status).toBe(200); // stale, still usable
		await sleep(150);
		expect((await app.request('/ready')).status).toBe(503);
	});

	test('waits for every warm issuer', async () => {
		tenantKeys.set('acme', [key.jwk]);
		tenantKeys.delete('globex');
		const auth = clavix({
			issuers: [issuerOf('acme'), issuerOf('globex')],
			audience: AUD,
			warm: [issuerOf('acme'), issuerOf('globex')],
			refetchMs: 0,
		});
		expect(await auth.ready()).toBe(false);
		tenantKeys.set('globex', [key.jwk]);
		expect(await auth.ready()).toBe(true);
	});

	test('with no warm issuer it is always ready, and fetches nothing', async () => {
		tenantKeys.delete('acme');
		const auth = clavix({ issuers: [issuerOf('acme')], audience: AUD });
		expect(await auth.ready()).toBe(true);
	});

	test('a warm issuer the allow-list refuses is a TypeError', () => {
		const base = { issuers: [issuerOf('acme')], audience: AUD };
		expect(() => clavix({ ...base, warm: [issuerOf('globex')] })).toThrow(
			TypeError,
		);
		expect(() =>
			clavix({
				domain: 'clavix.example',
				audience: AUD,
				warm: ['https://a.b.clavix.example'],
			}),
		).toThrow(TypeError);
		expect(() =>
			clavix({
				domain: 'clavix.example',
				audience: AUD,
				warm: ['https://acme.clavix.example'],
			}),
		).not.toThrow();
		expect(() =>
			clavix({
				issuers: [issuerOf('acme'), issuerOf('globex')],
				audience: AUD,
				maxIssuers: 1,
				warm: [issuerOf('acme'), issuerOf('globex')],
			}),
		).not.toThrow(); // pinned issuers are not counted against maxIssuers
	});
});
