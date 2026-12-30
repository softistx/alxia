import { afterEach, describe, expect, test } from 'bun:test';
import { alxia, trustProxy } from '@softistx/alxia';
import { jsonActions } from '../errors/json-actions';
import { oauthConsent } from '../oauth/consent';
import { mcpRelay } from './index';

const secret = { header: 'x-app-proxy-secret', value: 'k3y-0f-sixteen+chars' };
const ORIGIN = 'https://app.example';

let servers: Array<ReturnType<typeof Bun.serve>> = [];
afterEach(async () => {
	for (const server of servers) await server.stop(true);
	servers = [];
});

const peer = (address: string) =>
	({ requestIP: () => ({ address }) }) as unknown as Bun.Server<unknown>;

/** An API whose authorize sends the browser to the consent page of `ORIGIN`. */
function authorizing() {
	const server = Bun.serve({
		port: 0,
		fetch: () =>
			new Response(null, {
				status: 302,
				headers: { location: `${ORIGIN}/oauth/consent?request_id=r1` },
			}),
	});
	servers.push(server);
	return `http://localhost:${server.port}`;
}

const consentFor = (origin?: string) =>
	oauthConsent({
		json: jsonActions(),
		errors: { apiRefusal: () => undefined },
		viewer: async () => ({ viewer: { name: 'Ada' } }),
		caller: (_request, binding) => binding.headers,
		find: async (id: string) => ({ id }),
		approve: async () => ({ redirectTo: 'https://client.test/cb' }),
		deny: async () => ({ redirectTo: 'https://client.test/cb' }),
		requireBinding: true,
		...(origin !== undefined && { origin }),
	});

/** The relay sets the cookie; the browser comes back, the request seen as plain http. */
async function roundTrip(consentOrigin?: string) {
	const app = mcpRelay({
		api: authorizing(),
		secret,
		consent: { origin: ORIGIN },
	})(alxia({ proxy: trustProxy({ trusted: ['10.0.0.0/8'] }) }));
	const authorize = await app.fetch(
		new Request('http://app.example/oauth/authorize?client_id=c', {
			redirect: 'manual',
		}),
		peer('10.0.0.1'),
	);
	const set = authorize.headers.get('set-cookie') ?? '';
	const cookie = set.split(';')[0] ?? '';
	const back = new Request('http://app.example/oauth/consent?request_id=r1', {
		headers: { cookie },
	});
	return {
		set,
		answer: await consentFor(consentOrigin).loader(back),
	};
}

describe('relay then consent behind a TLS-ending proxy', () => {
	test('the relay’s cookie is found when oauthConsent gets the same origin', async () => {
		const { set, answer } = await roundTrip(ORIGIN);
		expect(set).toContain('__Host-alxia_oauth_request=r1');
		expect(answer.data.pending).toEqual({ id: 'r1' });
	});

	test('without it the request’s http scheme hides the cookie (the cause of the report)', async () => {
		const { answer } = await roundTrip();
		expect(answer.data.pending).toBeNull();
		expect(answer.init?.status).toBe(404);
	});
});
