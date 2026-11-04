import { describe, expect, expectTypeOf, test } from 'bun:test';
import { type GrantScope, oauthGrants } from './grants';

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

interface Grant {
	id: string;
	createdAt: string;
	scopes: { name: string; label: string }[];
}

// The API answers oldest first.
const grants: Grant[] = [
	{
		id: 'old',
		createdAt: '2026-01-01T00:00:00Z',
		scopes: [{ name: 'mcp:read', label: 'Read' }],
	},
	{
		id: 'new',
		createdAt: '2026-03-01T00:00:00Z',
		scopes: [{ name: 'other', label: 'Other' }],
	},
	{ id: 'mid', createdAt: '2026-02-01T00:00:00Z', scopes: [] },
];

function build(
	overrides: Partial<Parameters<typeof oauthGrants<string, Grant>>[0]> = {},
) {
	return oauthGrants<string, Grant>({
		list: async () => grants,
		revoke: async () => {},
		scopes: { 'mcp:read': { key: 'read', access: 'read' } },
		...overrides,
	});
}

describe('oauthGrants list', () => {
	test('sorts newest first without touching the API order', async () => {
		const out = await build().list('ctx');
		expect(out.map((g) => g.id)).toEqual(['new', 'mid', 'old']);
		expect(grants.map((g) => g.id)).toEqual(['old', 'new', 'mid']);
	});

	test('maps scopes through the table, unknown ones keep the API label', async () => {
		const out = await build().list('ctx');
		expect(out[2]?.scopes).toEqual([
			{ id: 'mcp:read', label: 'Read', key: 'read', access: 'read' },
		]);
		expect(out[0]?.scopes).toEqual([{ id: 'other', label: 'Other' }]);
	});

	test('passes the context to the app', async () => {
		let seen = '';
		await build({
			list: async (ctx) => {
				seen = ctx;
				return [];
			},
		}).list('c1');
		expect(seen).toBe('c1');
	});
});

describe('oauthGrants revoke', () => {
	test('revoked', async () => {
		const seen: string[] = [];
		const out = await build({
			revoke: async (ctx, id) => {
				seen.push(`${ctx}:${id}`);
			},
		}).revoke('c', 'g1');
		expect(out).toEqual({ status: 'revoked', id: 'g1' });
		expect(seen).toEqual(['c:g1']);
	});

	test('not found is already revoked (404 by default)', async () => {
		const out = await build({
			revoke: async () => {
				throw new ApiError('oauth.errors.not-found', 404);
			},
		}).revoke('c', 'g1');
		expect(out).toEqual({ status: 'already-revoked', id: 'g1' });
	});

	test('notFound option replaces the default', async () => {
		const route = build({
			notFound: (e) => e.code === 'oauth.errors.not-found',
			revoke: async () => {
				throw new ApiError('oauth.errors.not-found', 400);
			},
		});
		expect(await route.revoke('c', 'g1')).toEqual({
			status: 'already-revoked',
			id: 'g1',
		});
	});

	test('step-up code answers step-up, custom code honoured', async () => {
		const stepUp = await build({
			revoke: async () => {
				throw new ApiError('STEP_UP_REQUIRED', 403);
			},
		}).revoke('c', 'g1');
		expect(stepUp).toEqual({ status: 'step-up', id: 'g1' });
		const custom = await build({
			stepUpRequired: 'fresh',
			revoke: async () => {
				throw new ApiError('fresh', 403);
			},
		}).revoke('c', 'g1');
		expect(custom.status).toBe('step-up');
	});

	test('any other failure is thrown', async () => {
		await expect(
			build({
				revoke: async () => {
					throw new ApiError('boom', 500);
				},
			}).revoke('c', 'g1'),
		).rejects.toBeInstanceOf(ApiError);
		await expect(
			build({
				revoke: async () => {
					throw new Error('network');
				},
			}).revoke('c', 'g1'),
		).rejects.toThrow('network');
	});
});

describe('oauthGrants scope key type', () => {
	test('a literal scopes table types a listed scope key as its union', async () => {
		const scopes = {
			'catalog:read': { key: 'read', access: 'read' },
			'content:write': { key: 'write', access: 'write' },
		} as const;
		const route = oauthGrants({
			list: async () => grants,
			revoke: async () => {},
			scopes,
		});
		const [first] = await route.list('ctx');
		const scope = first?.scopes[0];
		type Key = 'read' | 'write';
		expectTypeOf(scope).toEqualTypeOf<GrantScope<Key> | undefined>();
		expectTypeOf(scope?.key).toEqualTypeOf<Key | undefined>();
		const words: Record<Key, string> = { read: 'Read', write: 'Write' };
		if (scope?.key !== undefined)
			expect(typeof words[scope.key]).toBe('string');
	});

	test('a table typed with plain strings keeps key as string', async () => {
		const route = oauthGrants({
			list: async () => grants,
			revoke: async () => {},
			scopes: { x: { key: 'read' } } as Record<string, { key?: string }>,
		});
		const [first] = await route.list('ctx');
		expectTypeOf(first?.scopes[0]?.key).toEqualTypeOf<string | undefined>();
	});
});
