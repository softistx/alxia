import { describe, expect, test } from 'bun:test';
import { apiKeys } from './api-keys';

class ApiError extends Error {
	override name = 'ApiError';
	readonly errors: never[] = [];
	constructor(
		readonly code: string | undefined,
		readonly status: number,
	) {
		super(code ?? 'failed');
	}
}

interface Key {
	id: string;
	name: string;
	createdAt: string;
}

// The API answers oldest first.
const keys: Key[] = [
	{ id: 'old', name: 'Laptop', createdAt: '2026-01-01T00:00:00Z' },
	{ id: 'new', name: 'Phone', createdAt: '2026-03-01T00:00:00Z' },
	{ id: 'mid', name: 'Desk', createdAt: '2026-02-01T00:00:00Z' },
];

const errors = {
	apiRefusal: (error: unknown) =>
		error instanceof ApiError
			? { message: `worded ${error.code}`, status: error.status }
			: undefined,
};

type Options = Parameters<
	typeof apiKeys<'en', string, Key, { name: string }>
>[0];

function build(overrides: Partial<Options> = {}) {
	return apiKeys<'en', string, Key, { name: string }>({
		errors,
		list: async () => keys,
		create: async (_ctx, input) => ({
			secret: 'sk_live_secret',
			apiKey: { id: 'k1', name: input.name, createdAt: '2026-04-01T00:00:00Z' },
		}),
		revoke: async () => {},
		...overrides,
	});
}

const refuse = (code: string | undefined, status: number) => async () => {
	throw new ApiError(code, status);
};

describe('apiKeys list', () => {
	test('sorts newest first without touching the API order', async () => {
		const out = await build().list('ctx');
		expect(out.map((k) => k.id)).toEqual(['new', 'mid', 'old']);
		expect(keys.map((k) => k.id)).toEqual(['old', 'new', 'mid']);
	});

	test('passes the context to the app call', async () => {
		const seen: string[] = [];
		await build({
			list: async (ctx) => {
				seen.push(ctx);
				return [];
			},
		}).list('caller');
		expect(seen).toEqual(['caller']);
	});
});

describe('apiKeys create', () => {
	test('answers the key and its secret, marked no-store', async () => {
		const seen: unknown[] = [];
		const out = await build({
			create: async (ctx, input) => {
				seen.push([ctx, input]);
				return {
					secret: 's',
					apiKey: { id: 'k1', name: input.name, createdAt: '' },
				};
			},
		}).create('caller', { name: 'MCP' }, 'en');
		expect(seen).toEqual([['caller', { name: 'MCP' }]]);
		expect(out.data).toEqual({
			ok: true,
			intent: 'create-key',
			secret: 's',
			apiKey: { id: 'k1', name: 'MCP', createdAt: '' },
		});
		expect(new Headers(out.init?.headers).get('cache-control')).toBe(
			'no-store',
		);
	});

	test('a session not confirmed lately answers stepUp with no message', async () => {
		const out = await build({ create: refuse('STEP_UP_REQUIRED', 403) }).create(
			'caller',
			{ name: 'MCP' },
			'en',
		);
		expect(out.data).toEqual({
			ok: false,
			intent: 'create-key',
			stepUp: true,
			error: '',
		});
		expect(out.init?.status).toBe(403);
	});

	test('an app-defined step-up code is read too', async () => {
		const out = await build({
			create: refuse('FRESH_SESSION', 403),
			stepUpRequired: 'FRESH_SESSION',
		}).create('caller', { name: 'MCP' }, 'en');
		expect(out.data).toMatchObject({ ok: false, stepUp: true });
	});

	test('another refusal is worded, with its status', async () => {
		const out = await build({
			create: refuse('apiKeys.errors.tooMany', 409),
		}).create('caller', { name: 'MCP' }, 'en');
		expect(out.data).toEqual({
			ok: false,
			intent: 'create-key',
			stepUp: false,
			error: 'worded apiKeys.errors.tooMany',
		});
		expect(out.init?.status).toBe(409);
	});

	test('a failure that is no refusal is thrown, for the error page', async () => {
		const boom = new Error('socket hang up');
		await expect(
			build({
				create: async () => {
					throw boom;
				},
			}).create('caller', { name: 'MCP' }, 'en'),
		).rejects.toBeDefined();
	});
});

describe('apiKeys revoke', () => {
	test('answers ok with the id', async () => {
		const seen: unknown[] = [];
		const out = await build({
			revoke: async (ctx, id) => {
				seen.push([ctx, id]);
			},
		}).revoke('caller', 'k1', 'en');
		expect(seen).toEqual([['caller', 'k1']]);
		expect(out.data).toEqual({
			ok: true,
			intent: 'revoke-key',
			id: 'k1',
			alreadyRevoked: false,
		});
	});

	test('a key the API no longer knows is already revoked, not an error', async () => {
		const out = await build({
			revoke: refuse('apiKeys.errors.notFound', 404),
		}).revoke('caller', 'k1', 'en');
		expect(out.data).toEqual({
			ok: true,
			intent: 'revoke-key',
			id: 'k1',
			alreadyRevoked: true,
		});
	});

	test('notFound can be the app’s own test', async () => {
		const out = await build({
			revoke: refuse('GONE', 410),
			notFound: (error) => error.code === 'GONE',
		}).revoke('caller', 'k1', 'en');
		expect(out.data).toMatchObject({ ok: true, alreadyRevoked: true });
	});

	test('a step-up is answered as such, even under a 404 test that would match', async () => {
		const out = await build({
			revoke: refuse('STEP_UP_REQUIRED', 403),
			notFound: () => true,
		}).revoke('caller', 'k1', 'en');
		expect(out.data).toEqual({
			ok: false,
			intent: 'revoke-key',
			id: 'k1',
			stepUp: true,
			error: '',
		});
		expect(out.init?.status).toBe(403);
	});

	test('another refusal is worded, with its status', async () => {
		const out = await build({
			revoke: refuse('apiKeys.errors.forbidden', 403),
		}).revoke('caller', 'k1', 'en');
		expect(out.data).toEqual({
			ok: false,
			intent: 'revoke-key',
			id: 'k1',
			stepUp: false,
			error: 'worded apiKeys.errors.forbidden',
		});
	});

	test('a 401 is thrown: the session caller redirects first', async () => {
		await expect(
			build({ revoke: refuse('UNAUTHENTICATED', 401) }).revoke(
				'caller',
				'k1',
				'en',
			),
		).rejects.toBeDefined();
	});
});
