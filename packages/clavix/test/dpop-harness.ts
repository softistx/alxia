import { expect } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { clavix } from '../src/clavix';
import { memoryDpopReplayStore } from '../src/dpop';
import { dpopClient } from './dpop';
import { issuerServer, signWith, testKey } from './issuer';

export const AUD = 'https://api.test';
export const ORIGIN = 'https://api.test';
export const now = Math.floor(Date.now() / 1000);
export const key = await testKey('k1');
// one server for every spec file of the run: bun test ends the process, which closes it
export const { issuerOf } = issuerServer(new Map([['acme', [key.jwk]]]));

export interface Requestable {
	request(path: string, init?: RequestInit): Promise<Response> | Response;
}

export const build = (
	extra: Record<string, unknown> = {},
	{ cookie, problem }: { cookie?: string; problem?: boolean } = {},
): Requestable => {
	const auth = clavix({
		issuers: { [issuerOf('acme')]: 'acme' },
		audience: AUD,
		dpop: { origin: ORIGIN, replay: memoryDpopReplayStore(), ...extra },
	});
	const guard = auth.bearer(cookie === undefined ? {} : { cookie });
	return (problem === true ? alxia({ errors: 'problem' }) : alxia())
		.use(guard)
		.get('/me', ({ user, reply }) => reply(200, { sub: user.subject }))
		.post('/things', ({ reply }) => reply(200, { ok: true }));
};

export const client = await dpopClient();
export const tokenFor = async (jkt: string | null = client.jkt) =>
	signWith(key, {
		iss: issuerOf('acme'),
		aud: AUD,
		exp: now + 600,
		iat: now,
		sub: 'ada',
		client_id: 'web',
		jti: crypto.randomUUID(),
		...(jkt === null ? {} : { cnf: { jkt } }),
	});

export interface Call {
	readonly token?: string;
	readonly proof?: string | null;
	readonly path?: string;
	readonly method?: string;
	readonly scheme?: string;
}
export async function call(app: Requestable, c: Call = {}) {
	const token = c.token ?? (await tokenFor());
	const headers: Record<string, string> = {
		authorization: `${c.scheme ?? 'DPoP'} ${token}`,
	};
	const path = c.path ?? '/me';
	const proof =
		c.proof === undefined
			? await client.proof({
					method: c.method ?? 'GET',
					url: `${ORIGIN}${path}`,
					token,
				})
			: c.proof;
	if (proof !== null) headers['dpop'] = proof;
	const response = await app.request(path, {
		method: c.method ?? 'GET',
		headers,
	});
	const body = (await response.json()) as { reason?: string };
	return { response, reason: body.reason };
}

export const refused = async (c: Call, reason: string, error?: string) => {
	const result = await call(build(), c);
	expect(result.response.status).toBe(401);
	expect(result.reason).toBe(reason);
	if (error !== undefined) {
		expect(result.response.headers.get('www-authenticate')).toContain(
			`error="${error}"`,
		);
	}
};
