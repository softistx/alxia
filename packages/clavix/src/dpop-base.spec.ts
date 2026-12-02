/** `dpop.base`: the public origin and path prefix, for a proxy that strips the prefix (#993). */
import { describe, expect, test } from 'bun:test';
import { build, client, ORIGIN, refused, tokenFor } from '../test/dpop-harness';
import { clavix } from './clavix';
import { memoryDpopReplayStore } from './dpop';

const behind = (base: string) => build({ origin: undefined, base });

async function viaProxy(app: ReturnType<typeof build>, htu: string) {
	const token = await tokenFor();
	const proof = await client.proof({ url: htu, token });
	// the API receives `/me`: the proxy stripped the prefix
	return app.request('/me', {
		headers: { authorization: `DPoP ${token}`, dpop: proof },
	});
}

describe('dpop.base', () => {
	test('htu is the base plus the received path', async () => {
		const app = behind('https://api.test/api/v1');
		expect((await viaProxy(app, 'https://api.test/api/v1/me')).status).toBe(
			200,
		);
	});

	test('a trailing slash on the base changes nothing', async () => {
		const app = behind('https://api.test/api/v1/');
		expect((await viaProxy(app, 'https://api.test/api/v1/me')).status).toBe(
			200,
		);
	});

	test('the stripped path, another prefix and a doubled prefix are refused', async () => {
		for (const htu of [
			`${ORIGIN}/me`,
			'https://api.test/api/v2/me',
			'https://api.test/api/v1/api/v1/me',
			'https://api.test/api/v1me',
		]) {
			const response = await viaProxy(behind('https://api.test/api/v1'), htu);
			expect(response.status).toBe(401);
			expect(((await response.json()) as { reason: string }).reason).toBe(
				'dpop_proof_url',
			);
		}
	});

	test('a base with no path is the origin', async () => {
		const app = behind('https://api.test');
		expect((await viaProxy(app, `${ORIGIN}/me`)).status).toBe(200);
	});

	test('the prefix is never read from a header', async () => {
		const app = behind('https://api.test/api/v1');
		const token = await tokenFor();
		const proof = await client.proof({ url: `${ORIGIN}/me`, token });
		const response = await app.request('/me', {
			headers: {
				authorization: `DPoP ${token}`,
				dpop: proof,
				'x-forwarded-prefix': '/api/v1',
				'x-forwarded-host': 'api.test',
			},
		});
		expect(response.status).toBe(401);
	});

	test('origin keeps working unchanged', () =>
		refused({ proof: null }, 'dpop_proof_missing'));

	test('is checked at startup', () => {
		const options = {
			issuers: ['https://a.test'],
			audience: 'https://api.test',
		};
		const replay = memoryDpopReplayStore();
		for (const base of [
			'https://api.test/api?x=1',
			'https://api.test/api#f',
			'https://api.test/api?',
			'https://user:pw@api.test/api',
			'ftp://api.test/api',
			'nope',
		]) {
			expect(() => clavix({ ...options, dpop: { base, replay } })).toThrow(
				'clavix: dpop.base must be an origin and an optional path prefix',
			);
		}
		expect(() => clavix({ ...options, dpop: { replay } })).toThrow(
			'dpop.origin or dpop.base is required, and only one of them',
		);
		expect(() =>
			clavix({
				...options,
				dpop: { origin: ORIGIN, base: 'https://api.test/x', replay },
			}),
		).toThrow('dpop.origin or dpop.base is required, and only one of them');
	});
});
