import { describe, expect, test } from 'bun:test';
import { jsonActions } from '../errors/json-actions';
import {
	type ConsentOptions,
	consentShouldRevalidate,
	oauthConsent,
} from './consent';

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

const errors = {
	apiRefusal: (error: unknown) =>
		error instanceof ApiError
			? { message: `refused ${error.code}`, status: error.status }
			: undefined,
};

type Calls = string[];

function build(
	overrides: Partial<
		ConsentOptions<string, string, { name: string }, { id: string }>
	> = {},
	calls: Calls = [],
) {
	return oauthConsent({
		json: jsonActions(),
		errors,
		viewer: async () => ({
			viewer: { name: 'Ada' },
			headers: { 'Set-Cookie': 'session=1' },
		}),
		caller: () => 'caller',
		find: async (id: string) => {
			calls.push(`find ${id}`);
			return { id };
		},
		approve: async ({ id, scopes }) => {
			calls.push(`approve ${id} ${scopes?.join(',') ?? '*'}`);
			return { redirectTo: 'https://client.test/cb?code=1' };
		},
		deny: async ({ id }) => {
			calls.push(`deny ${id}`);
			return { redirectTo: 'https://client.test/cb?error=access_denied' };
		},
		...overrides,
	});
}

const post = (body: unknown, contentType = 'application/json') =>
	new Request('https://app.test/oauth/consent', {
		method: 'POST',
		headers: { 'content-type': contentType, origin: 'https://app.test' },
		body: JSON.stringify(body),
	});

describe('oauthConsent loader', () => {
	test('answers the viewer and the pending request, never cached', async () => {
		const calls: Calls = [];
		const route = build({}, calls);
		const answer = await route.loader(
			new Request('https://app.test/oauth/consent?request_id=r1'),
		);
		expect(answer.data).toEqual({
			pending: { id: 'r1' },
			viewer: { name: 'Ada' },
			choices: [],
		});
		const headers = new Headers(answer.init?.headers);
		expect(headers.get('Cache-Control')).toBe('no-store');
		expect(headers.get('Set-Cookie')).toBe('session=1');
		expect(answer.init?.status).toBeUndefined();
		expect(calls).toEqual(['find r1']);
	});

	test('no request id in the address is a 404 without asking the API', async () => {
		const calls: Calls = [];
		const answer = await build({}, calls).loader(
			new Request('https://app.test/oauth/consent'),
		);
		expect(answer.data.pending).toBeNull();
		expect(answer.init?.status).toBe(404);
		expect(calls).toEqual([]);
	});

	test('an unknown request (404 from the API, or null) is a 404 page, any other failure is thrown', async () => {
		const url = 'https://app.test/oauth/consent?request_id=r1';
		const missing = await build({
			find: async () => {
				throw new ApiError('oauth.errors.not-found', 404);
			},
		}).loader(new Request(url));
		expect(missing.init?.status).toBe(404);
		const none = await build({ find: async () => null }).loader(
			new Request(url),
		);
		expect(none.init?.status).toBe(404);
		await expect(
			build({
				find: async () => {
					throw new ApiError('boom', 500);
				},
			}).loader(new Request(url)),
		).rejects.toBeInstanceOf(ApiError);
	});

	test('with choices, the picker’s options come with a pending request, read with its caller and viewer', async () => {
		const seen: unknown[] = [];
		const route = oauthConsent({
			json: jsonActions(),
			errors,
			viewer: async () => ({ viewer: { name: 'Ada' } }),
			caller: () => 'caller',
			find: async (id: string) => (id === 'r1' ? { id } : null),
			approve: async () => ({ redirectTo: 'https://client.test/cb' }),
			deny: async () => ({ redirectTo: 'https://client.test/cb' }),
			choices: async (caller, viewer) => {
				seen.push([caller, viewer]);
				return [{ type: 'tenant', id: 't1', label: 'Acme' }];
			},
		});
		const answer = await route.loader(
			new Request('https://app.test/oauth/consent?request_id=r1'),
		);
		expect(answer.data.choices).toEqual([
			{ type: 'tenant', id: 't1', label: 'Acme' },
		]);
		expect(seen).toEqual([['caller', { name: 'Ada' }]]);
		const none = await route.loader(
			new Request('https://app.test/oauth/consent?request_id=gone'),
		);
		expect(none.data.choices).toEqual([]);
		expect(seen).toHaveLength(1);
	});

	test('a guest leaves through the redirect the viewer step throws', async () => {
		const redirect = new Response(null, { status: 302 });
		const route = build({
			viewer: async () => {
				throw redirect;
			},
		});
		await expect(
			route.loader(new Request('https://app.test/oauth/consent?request_id=r1')),
		).rejects.toBe(redirect);
	});
});

describe('oauthConsent action', () => {
	test('approve sends the scopes and answers the callback address', async () => {
		const calls: Calls = [];
		const answer = await build({}, calls).action(
			post({ intent: 'approve', id: 'r1', scopes: ['a', 'b'] }),
			'en',
		);
		expect(answer).toEqual({
			ok: true,
			intent: 'approve',
			id: 'r1',
			redirectTo: 'https://client.test/cb?code=1',
		});
		expect(calls).toEqual(['approve r1 a,b']);
	});

	test('approve passes on the bound the picker chose', async () => {
		const given: unknown[] = [];
		const answer = await build({
			approve: async (input) => {
				given.push(input);
				return { redirectTo: 'https://client.test/cb?code=1' };
			},
		}).action(
			post({
				intent: 'approve',
				id: 'r1',
				bound: { type: 'tenant', id: 't1', extra: 'dropped' },
			}),
			'en',
		);
		expect(answer).toMatchObject({ ok: true, intent: 'approve' });
		expect(given).toEqual([{ id: 'r1', bound: { type: 'tenant', id: 't1' } }]);
	});

	test('requireBound refuses an approval without a bound, never a denial', async () => {
		const route = build({ requireBound: true });
		const thrown = await route
			.action(post({ intent: 'approve', id: 'r1' }), 'en')
			.catch((e) => e);
		expect(thrown.init.status).toBe(400);
		const calls: Calls = [];
		const denied = await build({ requireBound: true }, calls).action(
			post({ intent: 'deny', id: 'r1' }),
			'en',
		);
		expect(denied).toMatchObject({ ok: true, intent: 'deny' });
		expect(calls).toEqual(['deny r1']);
	});

	test('a deny ignores a bound, even a malformed one', async () => {
		const calls: Calls = [];
		const denied = await build({}, calls).action(
			post({ intent: 'deny', id: 'r1', bound: 'junk' }),
			'en',
		);
		expect(denied).toMatchObject({ ok: true, intent: 'deny' });
		expect(calls).toEqual(['deny r1']);
	});

	test('deny answers its callback', async () => {
		const calls: Calls = [];
		const answer = await build({}, calls).action(
			post({ intent: 'deny', id: 'r1' }),
			'en',
		);
		expect(answer).toMatchObject({ ok: true, intent: 'deny' });
		expect(calls).toEqual(['deny r1']);
	});

	test('an unsafe redirect is refused, not followed', async () => {
		const answer = (await build({
			approve: async () => ({ redirectTo: 'javascript:alert(1)' }),
		})
			.action(post({ intent: 'approve', id: 'r1' }), 'en')
			.catch((e) => e)) as unknown;
		expect(answer).toBeInstanceOf(Error);
	});

	test('a step-up refusal is stepUp with no message', async () => {
		const answer = (await build({
			approve: async () => {
				throw new ApiError('STEP_UP_REQUIRED', 403);
			},
		}).action(post({ intent: 'approve', id: 'r1' }), 'en')) as {
			data: unknown;
			init: { status: number };
		};
		expect(answer.data).toEqual({
			ok: false,
			intent: 'approve',
			id: 'r1',
			stepUp: true,
			expired: false,
			error: '',
		});
		expect(answer.init.status).toBe(403);
	});

	test('a request the API no longer knows is expired; another code is the worded error', async () => {
		const expired = (await build({
			deny: async () => {
				throw new ApiError('oauth.errors.not-found', 404);
			},
		}).action(post({ intent: 'deny', id: 'r1' }), 'en')) as { data: object };
		expect(expired.data).toMatchObject({
			expired: true,
			stepUp: false,
			error: '',
		});
		const other = (await build({
			deny: async () => {
				throw new ApiError('oauth.errors.invalid-scope', 400);
			},
		}).action(post({ intent: 'deny', id: 'r1' }), 'en')) as { data: object };
		expect(other.data).toMatchObject({
			expired: false,
			error: 'refused oauth.errors.invalid-scope',
		});
	});

	test('the codes can be set by the app', async () => {
		const answer = (await build({
			stepUpRequired: 'fresh-login',
			notFound: (error) => error.code === 'gone',
			approve: async () => {
				throw new ApiError('fresh-login', 403);
			},
		}).action(post({ intent: 'approve', id: 'r1' }), 'en')) as { data: object };
		expect(answer.data).toMatchObject({ stepUp: true });
	});

	test('a bad body is a 400, a form post goes back, another site is a 403', async () => {
		const route = build();
		for (const body of [
			{},
			{ intent: 'steal', id: 'r1' },
			{ intent: 'approve', id: '' },
			{ intent: 'approve', id: 'r1', scopes: [1] },
			{ intent: 'approve', id: 'r1', bound: 't1' },
			{ intent: 'approve', id: 'r1', bound: { type: 'tenant' } },
			{ intent: 'approve', id: 'r1', bound: { type: '', id: 't1' } },
			{ intent: 'approve', id: 'r1', bound: null },
		]) {
			const thrown = await route.action(post(body), 'en').catch((e) => e);
			expect(thrown.init.status).toBe(400);
		}
		const form = await route
			.action(post({ intent: 'deny', id: 'r1' }, 'text/plain'), 'en')
			.catch((e) => e);
		expect(form).toBeDefined();
		const cross = await route
			.action(
				new Request('https://app.test/oauth/consent', {
					method: 'POST',
					headers: {
						'content-type': 'application/json',
						origin: 'https://evil.test',
					},
					body: JSON.stringify({ intent: 'deny', id: 'r1' }),
				}),
				'en',
			)
			.catch((e) => e);
		expect(cross.init.status).toBe(403);
	});
});

describe('consentShouldRevalidate', () => {
	test('a submission never reloads; a navigation does as usual', () => {
		expect(
			consentShouldRevalidate({
				formMethod: 'POST',
				defaultShouldRevalidate: true,
			}),
		).toBe(false);
		expect(
			consentShouldRevalidate({
				defaultShouldRevalidate: true,
			}),
		).toBe(true);
		expect(
			consentShouldRevalidate({
				defaultShouldRevalidate: false,
			}),
		).toBe(false);
	});
});

describe('oauthConsent request binding', () => {
	const cookie = (id: string) => ({
		cookie: `__Host-alxia_oauth_request=${id}`,
	});
	const get = (id: string, headers: Record<string, string> = {}) =>
		new Request(`https://app.test/oauth/consent?request_id=${id}`, { headers });

	test('caller gets the binding: the id the cookie names and its header', async () => {
		const seen: unknown[] = [];
		const route = build({
			caller: (_request, binding) => {
				seen.push(binding);
				return 'caller';
			},
		});
		await route.loader(get('r1', cookie('r1')));
		await route.loader(get('r1'));
		expect(seen).toEqual([
			{ requestId: 'r1', headers: { 'x-alxia-oauth-request': 'r1' } },
			{ requestId: undefined, headers: {} },
		]);
	});

	test('bindingHeader renames the header', async () => {
		let seen: unknown;
		const route = build({
			bindingHeader: 'x-own',
			caller: (_request, binding) => {
				seen = binding.headers;
				return 'caller';
			},
		});
		await route.loader(get('r1', cookie('r1')));
		expect(seen).toEqual({ 'x-own': 'r1' });
	});

	test('origin: the cookie is read by the origin’s scheme, a request arriving as http included', async () => {
		const calls: Calls = [];
		const route = build(
			{ requireBinding: true, origin: 'https://app.test' },
			calls,
		);
		const behindProxy = new Request(
			'http://app.test/oauth/consent?request_id=r1',
			{
				headers: cookie('r1'),
			},
		);
		const answer = await route.loader(behindProxy);
		expect(answer.data.pending).toEqual({ id: 'r1' });
		const plain = new Request('http://app.test/oauth/consent?request_id=r1', {
			headers: { cookie: 'alxia_oauth_request=r1' },
		});
		expect((await route.loader(plain)).data.pending).toBeNull();
		const decision = new Request('http://app.test/oauth/consent', {
			method: 'POST',
			headers: { 'content-type': 'application/json', ...cookie('r1') },
			body: JSON.stringify({ intent: 'approve', id: 'r1' }),
		});
		expect(await route.action(decision, 'en')).toMatchObject({ ok: true });
	});

	test('without origin, an http request does not find the __Host- cookie (the issue)', async () => {
		const route = build({ requireBinding: true });
		const behindProxy = new Request(
			'http://app.test/oauth/consent?request_id=r1',
			{
				headers: cookie('r1'),
			},
		);
		expect((await route.loader(behindProxy)).data.pending).toBeNull();
	});

	test('origin must be an http(s) origin', () => {
		expect(() => build({ origin: 'nope' })).toThrow(
			'oauthConsent: origin must be an http(s) origin, got "nope"',
		);
		expect(() => build({ origin: 'ftp://x.test' })).toThrow(TypeError);
	});

	test('without requireBinding nothing changes: an unbound request is still looked up', async () => {
		const calls: Calls = [];
		const answer = await build({}, calls).loader(get('r1'));
		expect(answer.data.pending).toEqual({ id: 'r1' });
		expect(calls).toEqual(['find r1']);
	});

	test('requireBinding: a request this browser did not open is the expired state, the API never asked', async () => {
		const calls: Calls = [];
		const route = build({ requireBinding: true }, calls);
		for (const request of [get('r1'), get('r1', cookie('other'))]) {
			const answer = await route.loader(request);
			expect(answer.data.pending).toBeNull();
			expect(answer.init?.status).toBe(404);
			expect(new Headers(answer.init?.headers).get('Cache-Control')).toBe(
				'no-store',
			);
		}
		expect(calls).toEqual([]);
		const own = await route.loader(get('r1', cookie('r1')));
		expect(own.data.pending).toEqual({ id: 'r1' });
	});

	test('requireBinding: an unbound decision is expired and spends nothing', async () => {
		const calls: Calls = [];
		const route = build({ requireBinding: true }, calls);
		const answer = (await route.action(
			post({ intent: 'approve', id: 'r1' }),
			'en',
		)) as {
			data: { expired: boolean; ok: boolean };
			init?: { status?: number };
		};
		expect(answer.data).toMatchObject({ ok: false, expired: true });
		expect(answer.init?.status).toBe(404);
		expect(calls).toEqual([]);
		const bound = new Request('https://app.test/oauth/consent', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				origin: 'https://app.test',
				...cookie('r1'),
			},
			body: JSON.stringify({ intent: 'deny', id: 'r1' }),
		});
		expect(await route.action(bound, 'en')).toMatchObject({ ok: true });
		expect(calls).toEqual(['deny r1']);
	});
});
