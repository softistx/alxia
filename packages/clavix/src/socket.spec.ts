/**
 * The WebSocket path, on a real server: a connection authenticates at
 * `connection_init` (or by the handshake's headers), a DPoP proof is
 * single-use, and every refusal closes the socket with graxia's code.
 */
import { afterEach, describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { type GraphQLContext, graphql } from '@softistx/alxia-graphql';
import { createSchema } from '@softistx/graxia';
import { dpopClient } from '../test/dpop';
import {
	AUD,
	client,
	issuerOf,
	key,
	now,
	tokenFor,
} from '../test/dpop-harness';
import { signWith } from '../test/issuer';
import { clavix } from './clavix';
import { memoryDpopReplayStore } from './dpop';
import type { ClavixConnection, ClavixSocketOptions } from './socket';

const ORIGIN = 'https://api.test';
const base = alxia();
const schema = createSchema<GraphQLContext<typeof base>>()({
	typeDefs: /* GraphQL */ 'type Query { me: String! }',
	resolvers: {
		Query: {
			me: (_, __, context) =>
				(context as unknown as { user: { subject: string } }).user.subject,
		},
	},
});

let stop: (() => Promise<void>) | undefined;
afterEach(async () => {
	await stop?.();
	stop = undefined;
});

interface Serve {
	readonly dpop?: { base?: string; origin?: string };
	readonly socket?: ClavixSocketOptions;
	readonly path?: string;
}

function serve({ dpop, socket, path = '/graphql' }: Serve = {}) {
	const auth = clavix({
		issuers: { [issuerOf('acme')]: 'acme' },
		audience: AUD,
		dpop: {
			...(dpop ?? { origin: ORIGIN }),
			replay: memoryDpopReplayStore(),
		},
	});
	const app = alxia().plugin((app) =>
		graphql(app, {
			schema,
			ws: { path: path as '/graphql' },
			plugins: [auth.socket(socket).plugin],
		}),
	);
	const server = app.listen({ port: 0, signals: false });
	stop = () => app.stop(true);
	return `ws://localhost:${server.port}${path}`;
}

interface Outcome {
	readonly acked: boolean;
	readonly code: number | undefined;
	readonly me?: string;
	readonly ws: WebSocket;
}

/** Opens a socket, sends `connection_init`, and settles on the ack (after a `me` query when asked) or on the close. */
function connect(
	url: string,
	payload: Record<string, unknown> | undefined,
	{
		query = false,
		headers,
	}: { query?: boolean; headers?: Record<string, string> } = {},
): Promise<Outcome> {
	return new Promise((resolve) => {
		const ws = new WebSocket(url, {
			protocols: ['graphql-transport-ws'],
			...(headers === undefined ? {} : { headers }),
		} as never);
		let acked = false;
		ws.onopen = () =>
			ws.send(
				JSON.stringify({
					type: 'connection_init',
					...(payload === undefined ? {} : { payload }),
				}),
			);
		ws.onmessage = (event) => {
			const message = JSON.parse(String(event.data));
			if (message.type === 'connection_ack') {
				acked = true;
				if (query) {
					ws.send(
						JSON.stringify({
							id: '1',
							type: 'subscribe',
							payload: { query: '{ me }' },
						}),
					);
				} else {
					resolve({ acked, code: undefined, ws });
				}
			} else if (message.type === 'next') {
				resolve({ acked, code: undefined, me: message.payload.data.me, ws });
			}
		};
		ws.onclose = (event) => resolve({ acked, code: event.code, ws });
		ws.onerror = () => {};
	});
}

const GATE = 'https://api.test/graphql';
const proofFor = (token: string, url = GATE, method = 'GET') =>
	client.proof({ method, url, token });

describe('Bearer over a WebSocket', () => {
	test('a Bearer token is accepted at connection_init and the principal is the operation user', async () => {
		const url = serve();
		const token = await tokenFor(null);
		const out = await connect(
			url,
			{ authorization: `Bearer ${token}` },
			{ query: true },
		);
		expect(out.me).toBe('ada');
		out.ws.close();
	});

	test('no credentials, a bad token and a foreign scheme close with 4401', async () => {
		const url = serve();
		for (const payload of [
			undefined,
			{},
			{ authorization: 'Bearer not.a.jwt' },
			{ authorization: 'Basic abc' },
		]) {
			expect((await connect(url, payload)).code).toBe(4401);
		}
	});

	test('a token bound to a key presented as Bearer is refused (4401)', async () => {
		const url = serve();
		const token = await tokenFor();
		expect(
			(await connect(url, { authorization: `Bearer ${token}` })).code,
		).toBe(4401);
	});

	test('a token with a bad claim set is refused', async () => {
		const url = serve();
		const token = await signWith(key, {
			iss: issuerOf('acme'),
			aud: AUD,
			exp: now + 600,
			iat: now,
			sub: 'ada',
			jti: crypto.randomUUID(),
		});
		expect(
			(await connect(url, { authorization: `Bearer ${token}` })).code,
		).toBe(4401);
	});

	test('the handshake headers authenticate a client that can set them', async () => {
		const url = serve();
		const token = await tokenFor(null);
		const out = await connect(url, undefined, {
			headers: { authorization: `Bearer ${token}` },
		});
		expect(out.acked).toBe(true);
		out.ws.close();
	});
});

describe('DPoP over a WebSocket', () => {
	test('a valid proof in connection_init is accepted', async () => {
		const url = serve();
		const token = await tokenFor();
		const out = await connect(
			url,
			{ authorization: `DPoP ${token}`, dpop: await proofFor(token) },
			{ query: true },
		);
		expect(out.me).toBe('ada');
		out.ws.close();
	});

	test('the handshake carries the proof too', async () => {
		const url = serve();
		const token = await tokenFor();
		const out = await connect(url, undefined, {
			headers: { authorization: `DPoP ${token}`, dpop: await proofFor(token) },
		});
		expect(out.acked).toBe(true);
		out.ws.close();
	});

	test('a replayed proof is refused', async () => {
		const url = serve();
		const token = await tokenFor();
		const payload = {
			authorization: `DPoP ${token}`,
			dpop: await proofFor(token),
		};
		const first = await connect(url, payload);
		expect(first.acked).toBe(true);
		first.ws.close();
		expect((await connect(url, payload)).code).toBe(4401);
	});

	test('a missing proof, a wrong htu, a wrong htm, another token and another key are refused', async () => {
		const url = serve();
		const token = await tokenFor();
		const other = await tokenFor();
		const stranger = await dpopClient();
		const proofs = [
			undefined,
			await proofFor(token, 'https://api.test/other'),
			await proofFor(token, GATE, 'POST'),
			await proofFor(other),
			await stranger.proof({ method: 'GET', url: GATE, token }),
			'garbage',
		];
		for (const proof of proofs) {
			const out = await connect(url, {
				authorization: `DPoP ${token}`,
				...(proof === undefined ? {} : { dpop: proof }),
			});
			expect(out.code).toBe(4401);
		}
	});

	test('the ws scheme is not what htu holds', async () => {
		const url = serve();
		const token = await tokenFor();
		const proof = await proofFor(token, 'wss://api.test/graphql');
		const out = await connect(url, {
			authorization: `DPoP ${token}`,
			dpop: proof,
		});
		expect(out.code).toBe(4401);
	});

	test('a DPoP token that is not bound is refused', async () => {
		const url = serve();
		const token = await tokenFor(null);
		const out = await connect(url, {
			authorization: `DPoP ${token}`,
			dpop: await proofFor(token),
		});
		expect(out.code).toBe(4401);
	});

	test('behind a proxy that strips a prefix, htu is dpop.base plus the received path', async () => {
		const url = serve({ dpop: { base: 'https://api.test/api/v1/' } });
		const token = await tokenFor();
		const ok = await connect(url, {
			authorization: `DPoP ${token}`,
			dpop: await proofFor(token, 'https://api.test/api/v1/graphql'),
		});
		expect(ok.acked).toBe(true);
		ok.ws.close();
		const bare = await connect(url, {
			authorization: `DPoP ${token}`,
			dpop: await proofFor(token, GATE),
		});
		expect(bare.code).toBe(4401);
	});

	test('custom connectionParams keys', async () => {
		const url = serve({ socket: { authorization: 'token', proof: 'proof' } });
		const token = await tokenFor();
		const out = await connect(url, {
			token: `DPoP ${token}`,
			proof: await proofFor(token),
		});
		expect(out.acked).toBe(true);
		out.ws.close();
	});
});

describe('the life of a connection', () => {
	test('an app closes a connection with 4403 from its own registry (a disabled user)', async () => {
		const live = new Map<string, ClavixConnection>();
		const url = serve({
			socket: { onAuthenticated: (c) => live.set(c.principal.subject, c) },
		});
		const token = await tokenFor(null);
		const out = await connect(url, { authorization: `Bearer ${token}` });
		const closed = new Promise<number>((resolve) => {
			out.ws.onclose = (event) => resolve(event.code);
		});
		live.get('ada')?.close();
		expect(await closed).toBe(4403);
	});

	test('a socket is closed with 4403 when its token expires', async () => {
		const url = serve();
		const token = await signWith(key, {
			iss: issuerOf('acme'),
			aud: AUD,
			exp: Math.floor(Date.now() / 1000) + 2,
			iat: Math.floor(Date.now() / 1000),
			sub: 'ada',
			client_id: 'web',
			jti: crypto.randomUUID(),
		});
		const out = await connect(url, { authorization: `Bearer ${token}` });
		expect(out.acked).toBe(true);
		const code = await new Promise<number>((resolve) => {
			out.ws.onclose = (event) => resolve(event.code);
		});
		expect(code).toBe(4403);
	}, 10_000);
});
