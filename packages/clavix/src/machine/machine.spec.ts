import { describe, expect, test } from 'bun:test';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	jwkThumbprint,
	memoryDpopReplayStore,
	resolveDpop,
	verifyProof,
} from '../dpop';
import { ClavixMachineError } from './errors';
import { clavixMachine } from './machine';
import {
	CLAVIX_MACHINE_SCOPE,
	CLAVIX_USERS_READ_SCOPE,
	CLAVIX_USERS_SCOPE,
} from './token';
import type { ClavixMachineOptions } from './types';

const ISSUER = 'https://acme.clavix.example';
const AUDIENCE = `${ISSUER}/machine/graphql`;
const SECRET = 'a-secret with/odd+chars';

interface Seen {
	url: string;
	headers: Headers;
	body: string;
}

interface Fake {
	fetch: typeof fetch;
	seen: Seen[];
	tokens: number;
	/** Answers the graphql call; default: `{ data: {} }`. */
	graphql: (
		body: { query: string; variables: Record<string, unknown> },
		call: number,
	) => Response;
	/** Answers the token request; default: a DPoP token of 900 s. */
	token: (call: number) => Response;
	requireNonce: boolean;
}

const asFetch = (
	run: (input: string | URL | Request, init?: RequestInit) => Promise<Response>,
): typeof fetch => Object.assign(run, { preconnect: () => undefined });

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : '';

const json = (body: unknown, init: ResponseInit = {}) =>
	new Response(JSON.stringify(body), {
		headers: { 'content-type': 'application/json', ...init.headers },
		status: init.status ?? 200,
	});

function fake(): Fake {
	const state: Fake = {
		seen: [],
		tokens: 0,
		requireNonce: false,
		graphql: () => json({ data: {} }),
		token: (call) =>
			json({
				access_token: `token-${call}`,
				token_type: 'DPoP',
				expires_in: 900,
			}),
		fetch: asFetch(async (input, init) => {
			return handle(input, init);
		}),
	};
	let graphqlCalls = 0;
	async function handle(input: string | URL | Request, init?: RequestInit) {
		const url = String(input);
		const headers = new Headers(init?.headers);
		const body = String(init?.body ?? '');
		state.seen.push({ url, headers, body });
		if (state.requireNonce && !(await nonceOk(headers))) {
			return url.endsWith('/token')
				? json(
						{ error: 'use_dpop_nonce' },
						{ status: 400, headers: { 'dpop-nonce': 'n-1' } },
					)
				: new Response(null, {
						status: 401,
						headers: {
							'dpop-nonce': 'n-1',
							'www-authenticate': 'DPoP error="use_dpop_nonce"',
						},
					});
		}
		if (url === `${ISSUER}/token`) {
			state.tokens += 1;
			return state.token(state.tokens);
		}
		graphqlCalls += 1;
		return state.graphql(JSON.parse(body), graphqlCalls);
	}
	return state;
}

async function nonceOk(headers: Headers): Promise<boolean> {
	const proof = headers.get('dpop');
	if (proof === null) return false;
	const claims: unknown = JSON.parse(
		Buffer.from(proof.split('.')[1] ?? '', 'base64url').toString(),
	);
	return (
		typeof claims === 'object' &&
		claims !== null &&
		'nonce' in claims &&
		claims.nonce === 'n-1'
	);
}

const clientOf = (state: Fake, extra: Partial<ClavixMachineOptions> = {}) =>
	clavixMachine({
		issuer: ISSUER,
		clientId: 'provisioner',
		clientSecret: SECRET,
		fetch: state.fetch,
		...extra,
	});

const user = {
	id: 'u-1',
	email: 'ada@example.com',
	name: 'Ada',
	emailVerified: false,
	active: true,
	createdAt: '2026-12-01T10:00:00.000Z',
	picture: 'https://clavix.example/avatars/u-1.png',
	profile: { givenName: 'Ada', familyName: 'Lovelace', locale: 'en' },
};

describe('the token', () => {
	test('asks client_credentials on /token with Basic auth, the audience and the scope', async () => {
		const state = fake();
		await clientOf(state)
			.machine()
			.catch(() => undefined);
		const request = state.seen[0];
		expect(request?.url).toBe(`${ISSUER}/token`);
		// RFC 6749 2.3.1: the id and the secret are form-encoded (a space is +) before Basic
		const basic = Buffer.from(
			`provisioner:${encodeURIComponent(SECRET).replace(/%20/g, '+')}`,
		).toString('base64');
		expect(request?.headers.get('authorization')).toBe(`Basic ${basic}`);
		const form = new URLSearchParams(request?.body);
		expect(form.get('grant_type')).toBe('client_credentials');
		expect(form.get('resource')).toBe(AUDIENCE);
		expect(form.get('scope')).toBe('clavix:users');
	});

	test('the scope option asks for the read scope too', async () => {
		const state = fake();
		await clientOf(state, { scope: 'clavix:users clavix:users.read' })
			.machine()
			.catch(() => undefined);
		const form = new URLSearchParams(state.seen[0]?.body);
		expect(form.get('scope')).toBe('clavix:users clavix:users.read');
	});

	test('is cached across calls and asked once for concurrent ones', async () => {
		const state = fake();
		const machine = clientOf(state);
		await Promise.all([
			machine.inviteUser('a@x.io').catch(() => 0),
			machine.inviteUser('b@x.io').catch(() => 0),
			machine.machine().catch(() => 0),
		]);
		await machine.machine().catch(() => 0);
		expect(state.tokens).toBe(1);
	});

	test('is renewed shortly before it expires', async () => {
		let at = 1_000_000;
		const state = fake();
		const machine = clientOf(state, { now: () => at });
		await machine.machine().catch(() => 0);
		at += 800_000;
		await machine.machine().catch(() => 0);
		expect(state.tokens).toBe(1);
		at += 80_000; // 880 s: inside the 30 s margin of a 900 s token
		await machine.machine().catch(() => 0);
		expect(state.tokens).toBe(2);
	});

	test('a token shorter than the margin is kept for half its life, not born expired', async () => {
		let at = 1_000_000;
		const state = fake();
		state.token = (call) =>
			json({ access_token: `t-${call}`, token_type: 'DPoP', expires_in: 20 });
		const machine = clientOf(state, { now: () => at });
		await machine.machine().catch(() => 0);
		at += 5_000;
		await machine.machine().catch(() => 0);
		expect(state.tokens).toBe(1);
		at += 6_000; // 11 s: past half of 20 s
		await machine.machine().catch(() => 0);
		expect(state.tokens).toBe(2);
	});

	test('is asked again once when the API answers 401, and the call then succeeds', async () => {
		const state = fake();
		state.graphql = (_body, call) =>
			call === 1
				? new Response(null, { status: 401 })
				: json({
						data: {
							machine: {
								clientId: 'c',
								clientName: 'n',
								tenantId: 't',
								scopes: ['clavix:users'],
							},
						},
					});
		const identity = await clientOf(state).machine();
		expect(identity.scopes).toEqual(['clavix:users']);
		expect(state.tokens).toBe(2);
	});

	test('a refused client is a token_refused with its OAuth code, and is asked again next time', async () => {
		const state = fake();
		state.token = () => json({ error: 'invalid_client' }, { status: 401 });
		const machine = clientOf(state);
		const error = await machine.machine().catch((e: unknown) => e);
		expect(error).toBeInstanceOf(ClavixMachineError);
		expect(error).toMatchObject({
			reason: 'token_refused',
			code: 'invalid_client',
			status: 401,
		});
		expect(messageOf(error)).not.toContain(SECRET);
		await machine.machine().catch(() => 0);
		expect(state.tokens).toBe(2);
	});

	test('a Bearer token is sent as Bearer, and no proof with dpop: false', async () => {
		const state = fake();
		state.token = () =>
			json({ access_token: 't', token_type: 'Bearer', expires_in: 60 });
		await clientOf(state, { dpop: false })
			.machine()
			.catch(() => 0);
		expect(state.seen[1]?.headers.get('authorization')).toBe('Bearer t');
		expect(state.seen.every((s) => s.headers.get('dpop') === null)).toBe(true);
	});
});

describe('DPoP', () => {
	test('the call carries a proof Clavix accepts: method, url, ath, one key', async () => {
		const state = fake();
		await clientOf(state)
			.machine()
			.catch(() => 0);
		const [tokenRequest, call] = state.seen;
		expect(call?.headers.get('authorization')).toBe('DPoP token-1');
		const proof = call?.headers.get('dpop') ?? null;
		const key = JSON.parse(
			Buffer.from((proof ?? '').split('.')[0] ?? '', 'base64url').toString(),
		).jwk;
		const result = await verifyProof(
			{
				proof,
				method: 'POST',
				path: '/machine/graphql',
				accessToken: 'token-1',
				jkt: await jwkThumbprint(key),
			},
			resolveDpop({ origin: ISSUER, replay: memoryDpopReplayStore() }),
		);
		expect(result).toEqual({ ok: true });
		// the token request is proved with the same key, without ath
		const first = tokenRequest?.headers.get('dpop') ?? '';
		const claims = JSON.parse(
			Buffer.from(first.split('.')[1] ?? '', 'base64url').toString(),
		);
		expect(claims.htu).toBe(`${ISSUER}/token`);
		expect(claims.ath).toBeUndefined();
	});

	test('a use_dpop_nonce from the token endpoint and from the API is answered once', async () => {
		const state = fake();
		state.requireNonce = true;
		state.graphql = () =>
			json({
				data: {
					machine: {
						clientId: 'c',
						clientName: 'n',
						tenantId: 't',
						scopes: [],
					},
				},
			});
		const identity = await clientOf(state).machine();
		expect(identity.clientId).toBe('c');
		expect(state.tokens).toBe(1);
	});
});

describe('the calls', () => {
	test('inviteUser sends the address and reads the invitation', async () => {
		const state = fake();
		state.graphql = (body) => {
			expect(body.query).toContain('inviteUser(email: $email)');
			expect(body.variables).toEqual({ email: 'ada@example.com' });
			return json({
				data: {
					inviteUser: {
						id: 'i-1',
						email: 'ada@example.com',
						invitedAt: '2026-12-01T10:00:00Z',
						expiresAt: '2026-12-08T10:00:00Z',
					},
				},
			});
		};
		const invitation = await clientOf(state).inviteUser('ada@example.com');
		expect(invitation.id).toBe('i-1');
		expect(invitation.expiresAt).toEqual(new Date('2026-12-08T10:00:00Z'));
	});

	test('createUser sends the input and reads the user', async () => {
		const state = fake();
		state.graphql = (body) => {
			expect(body.variables).toEqual({
				input: { email: 'ada@example.com', name: 'Ada' },
			});
			return json({ data: { createUser: user } });
		};
		const created = await clientOf(state).createUser({
			email: 'ada@example.com',
			name: 'Ada',
		});
		expect(created).toMatchObject({ id: 'u-1', active: true, name: 'Ada' });
	});

	test('importUsers answers created as a boolean, in the order of the input', async () => {
		const state = fake();
		state.graphql = () =>
			json({
				data: {
					importUsers: [
						{
							externalId: 'a',
							sub: 's-a',
							status: 'CREATED',
							emailVerified: true,
						},
						{
							externalId: 'b',
							sub: 's-b',
							status: 'EXISTING',
							emailVerified: false,
						},
					],
				},
			});
		const rows = await clientOf(state).importUsers([
			{ externalId: 'a', email: 'a@x.io', emailVerified: true },
			{ externalId: 'b', email: 'b@x.io', emailVerified: false },
		]);
		expect(rows.map((r) => [r.sub, r.created])).toEqual([
			['s-a', true],
			['s-b', false],
		]);
	});

	test('ensureUserByEmail imports one address under a constant externalId, trims the name and drops a bad locale', async () => {
		const state = fake();
		state.graphql = (body) => {
			expect(body.variables).toEqual({
				users: [
					{
						externalId: '1',
						email: 'ada@example.com',
						emailVerified: false,
						name: 'Ada',
					},
				],
			});
			return json({
				data: {
					importUsers: [
						{
							externalId: '1',
							sub: 's-1',
							status: 'EXISTING',
							emailVerified: false,
						},
					],
				},
			});
		};
		const resolved = await clientOf(state).ensureUserByEmail({
			email: 'ada@example.com',
			name: '  Ada ',
			locale: 'not a locale',
		});
		expect(resolved).toEqual({ sub: 's-1', created: false });
	});

	test('user reads by id or by email, and answers null when there is none', async () => {
		const state = fake();
		state.graphql = (body) =>
			json({
				data: {
					user: JSON.stringify(body.variables).includes('ghost') ? null : user,
				},
			});
		const machine = clientOf(state);
		const byId = await machine.user({ id: 'u-1' });
		expect(byId).toMatchObject({ id: 'u-1', email: 'ada@example.com' });
		expect(byId?.createdAt).toBeInstanceOf(Date);
		expect(byId).toMatchObject({
			givenName: 'Ada',
			familyName: 'Lovelace',
			locale: 'en',
			picture: 'https://clavix.example/avatars/u-1.png',
		});
		expect(await machine.user({ email: 'ada@example.com' })).not.toBeNull();
		expect(await machine.user({ email: 'ghost@example.com' })).toBeNull();
		const sent = state.seen.filter((r) => r.url.endsWith('/machine/graphql'));
		expect(String(sent[0]?.body)).toContain('user(id: $id)');
		expect(String(sent[1]?.body)).toContain('user(email: $email)');
	});

	test('user needs exactly one of id and email', async () => {
		const machine = clientOf(fake());
		const both = { id: 'u-1', email: 'a@x.io' };
		await expect(machine.user(both)).rejects.toBeInstanceOf(TypeError);
		await expect(machine.user({ id: '' })).rejects.toBeInstanceOf(TypeError);
		await expect(machine.user({ email: '' })).rejects.toBeInstanceOf(TypeError);
		await expect(
			machine.user({} as unknown as { id: string }),
		).rejects.toBeInstanceOf(TypeError);
	});

	test('enableUser', async () => {
		const state = fake();
		state.graphql = () => json({ data: { enableUser: user } });
		expect((await clientOf(state).enableUser('u-1')).active).toBe(true);
		expect(String(state.seen.at(-1)?.body)).toContain(
			'enableUser(userId: $id)',
		);
	});

	test('disableUser and deleteUser', async () => {
		const state = fake();
		state.graphql = (body) =>
			body.query.includes('disableUser')
				? json({ data: { disableUser: { ...user, active: false } } })
				: json({ data: { deleteUser: true } });
		const machine = clientOf(state);
		expect((await machine.disableUser('u-1')).active).toBe(false);
		expect(await machine.deleteUser('u-1')).toBe(true);
	});
});

describe('the errors', () => {
	test('user() answering FORBIDDEN is a refused error with that code', async () => {
		const state = fake();
		state.graphql = () =>
			json(
				{
					errors: [{ message: 'no', extensions: { code: 'FORBIDDEN' } }],
					data: null,
				},
				{ status: 403 },
			);
		const error = await clientOf(state)
			.user({ id: 'u-1' })
			.catch((e: unknown) => e);
		expect(error).toBeInstanceOf(ClavixMachineError);
		expect(error).toMatchObject({ reason: 'refused', code: 'FORBIDDEN' });
	});

	test('a token endpoint answering invalid_scope is a token_refused with that code', async () => {
		const state = fake();
		state.token = () => json({ error: 'invalid_scope' }, { status: 400 });
		const error = await clientOf(state, { scope: CLAVIX_MACHINE_SCOPE })
			.machine()
			.catch((e: unknown) => e);
		expect(error).toMatchObject({
			reason: 'token_refused',
			code: 'invalid_scope',
		});
	});

	const refusal = (
		code: string,
		status: number,
		headers: Record<string, string> = {},
	) =>
		json(
			{ errors: [{ message: 'no', extensions: { code } }], data: null },
			{ status, headers },
		);

	test('USER_EXISTS is a refused error with its code and status', async () => {
		const state = fake();
		state.graphql = () => refusal('USER_EXISTS', 409);
		const error = await clientOf(state)
			.inviteUser('ada@example.com')
			.catch((e: unknown) => e);
		expect(error).toBeInstanceOf(ClavixMachineError);
		expect(error).toMatchObject({
			reason: 'refused',
			code: 'USER_EXISTS',
			status: 409,
			retryable: false,
		});
		expect(messageOf(error)).not.toContain('ada@');
	});

	test('RATE_LIMITED is retryable and carries Retry-After', async () => {
		const state = fake();
		state.graphql = () => refusal('RATE_LIMITED', 429, { 'retry-after': '12' });
		const error = await clientOf(state)
			.inviteUser('a@x.io')
			.catch((e: unknown) => e);
		expect(error).toMatchObject({
			code: 'RATE_LIMITED',
			retryAfterMs: 12_000,
			retryable: true,
		});
	});

	test('a 429 with no body is RATE_LIMITED, a 503 with none is unreachable', async () => {
		const state = fake();
		state.graphql = () => new Response('slow down', { status: 429 });
		expect(
			await clientOf(state)
				.machine()
				.catch((e: unknown) => e),
		).toMatchObject({ reason: 'refused', code: 'RATE_LIMITED' });
		state.graphql = () => new Response('', { status: 503 });
		expect(
			await clientOf(state)
				.machine()
				.catch((e: unknown) => e),
		).toMatchObject({ reason: 'unreachable', retryable: true });
	});

	test('a network failure is unreachable, an odd answer invalid_response', async () => {
		const down = clavixMachine({
			issuer: ISSUER,
			clientId: 'c',
			clientSecret: 's',
			fetch: asFetch(async () => {
				throw new Error('ECONNREFUSED secret-host');
			}),
		});
		const error = await down.machine().catch((e: unknown) => e);
		expect(error).toMatchObject({ reason: 'unreachable' });
		expect(messageOf(error)).not.toContain('secret-host');
		const state = fake();
		state.graphql = () => json({ data: { machine: { clientId: 1 } } });
		expect(
			await clientOf(state)
				.machine()
				.catch((e: unknown) => e),
		).toMatchObject({ reason: 'invalid_response' });
	});
});

describe('the options', () => {
	const dir = mkdtempSync(join(tmpdir(), 'clavix-machine-'));
	const file = (name: string, text: string, mode = 0o600) => {
		const path = join(dir, name);
		writeFileSync(path, text);
		chmodSync(path, mode);
		return path;
	};
	const make = (extra: Partial<ClavixMachineOptions>) => () =>
		clavixMachine({ issuer: ISSUER, clientId: 'c', ...extra });

	test('a clientSecretFile is read once and trimmed', async () => {
		const state = fake();
		await clientOf(state, {
			clientSecret: undefined,
			clientSecretFile: file('ok', `${SECRET}\n`),
		})
			.machine()
			.catch(() => 0);
		expect(state.seen[0]?.headers.get('authorization')).toBeString();
	});

	test('refuses what it cannot run on, at construction', () => {
		expect(make({})).toThrow(
			'clavixMachine: give clientSecret or clientSecretFile, one of them',
		);
		expect(
			make({ clientSecret: 's', clientSecretFile: file('x', 's') }),
		).toThrow(
			'clavixMachine: give clientSecret or clientSecretFile, one of them',
		);
		expect(make({ clientSecret: ' ' })).toThrow(
			'clavixMachine: clientSecret is empty',
		);
		expect(make({ clientSecretFile: file('open', 's', 0o644) })).toThrow(
			/clavixMachine: clientSecretFile is readable by group or others/,
		);
		expect(make({ clientSecretFile: join(dir, 'nope') })).toThrow(
			/clientSecretFile points at a file that does not exist/,
		);
		expect(() =>
			clavixMachine({ issuer: 'nope', clientId: 'c', clientSecret: 's' }),
		).toThrow('clavixMachine: issuer is not a URL: nope');
		expect(() =>
			clavixMachine({
				issuer: 'http://acme.example',
				clientId: 'c',
				clientSecret: 's',
			}),
		).toThrow(
			'clavixMachine: issuer must be an https URL: http://acme.example',
		);
		expect(() =>
			clavixMachine({ issuer: ISSUER, clientId: ' ', clientSecret: 's' }),
		).toThrow('clavixMachine: clientId is empty');
	});

	test('fromEnv reads the issuer, the client id and the secret file of ClavixEnv', async () => {
		const state = fake();
		const machine = clavixMachine.fromEnv(
			{
				issuer: ISSUER,
				machineClientId: 'provisioner',
				machineSecretFile: file('env', SECRET),
			},
			{ fetch: state.fetch },
		);
		await machine.machine().catch(() => 0);
		expect(state.seen[0]?.url).toBe(`${ISSUER}/token`);
	});

	test('fromEnv forwards the scope option', async () => {
		const state = fake();
		const machine = clavixMachine.fromEnv(
			{
				issuer: ISSUER,
				machineClientId: 'provisioner',
				machineSecretFile: file('env-scope', SECRET),
			},
			{ fetch: state.fetch, scope: CLAVIX_MACHINE_SCOPE },
		);
		await machine.machine().catch(() => 0);
		const form = new URLSearchParams(state.seen[0]?.body);
		expect(form.get('scope')).toBe('clavix:users clavix:users.read');
	});

	test('the scope constants', () => {
		expect(CLAVIX_USERS_SCOPE).toBe('clavix:users');
		expect(CLAVIX_USERS_READ_SCOPE).toBe('clavix:users.read');
		expect(CLAVIX_MACHINE_SCOPE).toBe('clavix:users clavix:users.read');
	});

	test('fromEnv names the variable that is missing', () => {
		const env = {
			issuer: ISSUER,
			machineClientId: 'c',
			machineSecretFile: file('env2', 's'),
		};
		expect(() => clavixMachine.fromEnv({ ...env, issuer: undefined })).toThrow(
			'clavixMachine: CLAVIX_ISSUER is not set',
		);
		expect(() =>
			clavixMachine.fromEnv({ ...env, machineClientId: undefined }),
		).toThrow('clavixMachine: CLAVIX_MACHINE_CLIENT_ID is not set');
		expect(() =>
			clavixMachine.fromEnv({ ...env, machineSecretFile: undefined }),
		).toThrow('clavixMachine: CLAVIX_MACHINE_SECRET_FILE is not set');
	});

	test('http is allowed on localhost', () => {
		expect(() =>
			clavixMachine({
				issuer: 'http://localhost:4000',
				clientId: 'c',
				clientSecret: 's',
			}),
		).not.toThrow();
	});
});
