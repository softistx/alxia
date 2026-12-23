import { describe, expect, test } from 'bun:test';
import { get, INTERNAL, setup, signIn } from '../../test/clavix/setup';
import { API } from '../../test/oidc/fake-issuer';
import { proxyMediaRead, proxyMediaWrite } from '../media';
import { OidcError } from '../oidc';
import { createSubscriptionProxy } from '../subscription';
import type { Send } from './api-url';

/** A signed-in visitor whose token has ended while the token endpoint answers 503. */
async function inOutage() {
	let fetcher: (url: string, init?: RequestInit) => Promise<Response>;
	const app = setup(
		{ expiresIn: 0 },
		{
			fetch: async (url, init) =>
				String(init?.body ?? '').includes('grant_type=refresh_token')
					? new Response('down', { status: 503 })
					: fetcher(url, init),
		},
	);
	fetcher = (url, init) => app.issuer.fetcher(url.replace(INTERNAL, API), init);
	const { cookie } = await signIn(app);
	const request = (path = '/orders') => get(path, { headers: { cookie } });
	return { ...app, request };
}

const failureOf = async (promise: Promise<unknown>) =>
	promise.then(
		() => {
			throw new Error('expected a rejection');
		},
		(error: unknown) => error,
	);

const expectOutage = (error: unknown) => {
	expect(error).toBeInstanceOf(OidcError);
	expect((error as OidcError).transient).toBe(true);
};

describe('viewer while the provider is down', () => {
	test('a client that answers null does not make a signed-out visitor', async () => {
		const { clavix, request } = await inOutage();
		const load = async (send: Send) => {
			await send(clavix.apiUrl()).catch(() => undefined);
			return null;
		};
		expectOutage(await failureOf(clavix.viewer(request(), load)));
	});

	test('a client that wraps the error does not hide it', async () => {
		const { clavix, request } = await inOutage();
		const load = async (send: Send) => {
			try {
				await send(clavix.apiUrl());
			} catch (cause) {
				throw new Error('request failed', { cause });
			}
			return null;
		};
		expectOutage(await failureOf(clavix.viewer(request(), load)));
	});

	test('userOf answers null and sets no cookie', async () => {
		const { clavix, request } = await inOutage();
		const asked = request();
		expect(await clavix.userOf(asked)).toBeNull();
		expect(await clavix.refreshedCookies(asked)).toEqual([]);
	});
});

describe('the relays while the provider is down', () => {
	test('the tokens are not "nobody": they throw, and fetch answers 503', async () => {
		const { clavix, request, reached } = await inOutage();
		expectOutage(await failureOf(clavix.relay.tokenOf(request())));
		expectOutage(await failureOf(clavix.relay.liveTokenOf(request())));
		const answer = await clavix.relay.fetch(
			async () => new Response('never'),
			request(),
		)(
			new Request(`${INTERNAL}/media/x`, {
				headers: { authorization: 'Bearer old' },
			}),
		);
		expect(answer.status).toBe(503);
		expect(reached).toEqual([]);
	});

	test('the media proxy answers 503 to a read and a write', async () => {
		const { clavix, request } = await inOutage();
		const options = {
			api: INTERNAL,
			kinds: { avatars: { maxBytes: 100 } },
			getToken: (asked: Request) => clavix.relay.tokenOf(asked),
		};
		const path = '/media/avatars/0f8fad5b-d9cb-469f-a165-70867728950e';
		const read = await proxyMediaRead({ request: request(path) }, options);
		expect(read.status).toBe(503);
		expect(await read.json()).toEqual({ error: 'unavailable' });
		const write = await proxyMediaWrite(
			{ request: new Request(request(path), { method: 'DELETE' }) },
			options,
		);
		expect(write.status).toBe(503);
	});

	test('the subscription proxy answers 503', async () => {
		const { clavix, request } = await inOutage();
		const live = createSubscriptionProxy({
			endpoint: `${INTERNAL}/graphql`,
			allow: { Events: 'subscription Events { events }' },
			getToken: (asked) => clavix.relay.liveTokenOf(asked),
		});
		const answer = await live.loader({
			request: request('/live?operationName=Events'),
		});
		expect(answer.status).toBe(503);
	});
});
