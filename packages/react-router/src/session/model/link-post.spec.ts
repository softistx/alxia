import { describe, expect, test } from 'bun:test';
import { postLinkArgs, postLinkRequest } from './link-post';

const answering = (body: unknown, status = 200) =>
	(async () => Response.json(body, { status })) as unknown as typeof fetch;

describe('postLinkRequest', () => {
	test('sent is accepted', async () => {
		expect(
			await postLinkRequest('/x', 'a@b.c', {
				fetch: answering({ sent: true }),
			}),
		).toBeUndefined();
	});

	test('posts { input: { email } } as JSON', async () => {
		let seen: RequestInit | undefined;
		await postLinkRequest('/x', 'a@b.c', {
			fetch: (async (_u: string, init: RequestInit) => {
				seen = init;
				return Response.json({ sent: true });
			}) as unknown as typeof fetch,
		});
		expect(seen?.body).toBe(JSON.stringify({ input: { email: 'a@b.c' } }));
	});

	test('a wait is the form message and retryAfter', async () => {
		const out = await postLinkRequest('/x', 'a@b.c', {
			fetch: answering(
				{ formError: 'Wait', throttled: true, retryAfter: 30 },
				429,
			),
		});
		expect(out).toEqual({ form: 'Wait', retryAfter: 30, email: undefined });
	});

	test('a field error lands under its name', async () => {
		const out = await postLinkRequest('/x', 'bad', {
			fetch: answering({ fieldErrors: { email: 'Invalid' } }, 400),
		});
		expect(out?.email).toBe('Invalid');
	});
});

describe('postLinkArgs', () => {
	test('a { redirect } is followed, not shown as a success or a refusal', async () => {
		const to: string[] = [];
		const out = await postLinkArgs('/x', {}, ['password'], {
			fetch: answering({ redirect: '/sign-in' }),
			navigate: (l) => to.push(l),
		});
		expect(out).toBeUndefined();
		expect(to).toEqual(['/sign-in']);
	});

	test('a shapeless answer or a network failure is a form message', async () => {
		const empty = await postLinkArgs('/x', {}, ['password'], {
			fetch: answering({}),
		});
		expect(empty?.form).toBeTruthy();
		const down = await postLinkArgs('/x', {}, ['password'], {
			fetch: (() =>
				Promise.reject(new Error('net'))) as unknown as typeof fetch,
		});
		expect(down?.form).toBeTruthy();
	});

	test('fieldErrors not listed are left out', async () => {
		const out = await postLinkArgs('/x', {}, ['password'], {
			fetch: answering({ fieldErrors: { password: 'Short', other: 'x' } }, 400),
		});
		expect(out).toMatchObject({ password: 'Short' });
		expect(out).not.toHaveProperty('other');
	});

	test('unreachable words the failure in the app’s language', async () => {
		const out = await postLinkArgs('/x', {}, ['password'], {
			fetch: answering({}),
			unreachable: 'Une erreur est survenue.',
		});
		expect(out?.form).toBe('Une erreur est survenue.');
		const down = await postLinkArgs('/x', {}, ['password'], {
			fetch: (() =>
				Promise.reject(new Error('net'))) as unknown as typeof fetch,
			unreachable: 'Hors ligne.',
		});
		expect(down?.form).toBe('Hors ligne.');
	});

	test('replace follows with location.replace semantics', async () => {
		const seen: [string, boolean][] = [];
		await postLinkArgs('/x', {}, [], {
			fetch: answering({ redirect: '/sign-in', replace: true }),
			navigate: (l, { replace }) => seen.push([l, replace]),
		});
		expect(seen).toEqual([['/sign-in', true]]);
	});

	test('a refused answer carrying { redirect } or { sent } is not followed', async () => {
		const to: string[] = [];
		const redirected = await postLinkArgs('/x', {}, ['password'], {
			fetch: answering({ redirect: '/x' }, 500),
			navigate: (l) => to.push(l),
		});
		expect(to).toEqual([]);
		expect(redirected?.form).toBeTruthy();
		const sent = await postLinkArgs('/x', {}, ['password'], {
			fetch: answering({ sent: true }, 500),
		});
		expect(sent?.form).toBeTruthy();
	});

	test('posts JSON with the marker header, POST and same-origin credentials', async () => {
		let seen: RequestInit | undefined;
		await postLinkArgs('/x', { a: 1 }, [], {
			fetch: (async (_u: string, init: RequestInit) => {
				seen = init;
				return Response.json({ sent: true });
			}) as unknown as typeof fetch,
		});
		expect(seen?.method).toBe('POST');
		expect(seen?.credentials).toBe('same-origin');
		expect(seen?.headers).toEqual({
			'content-type': 'application/json',
			'x-alxia-link': 'json',
		});
	});

	test('the default navigate calls location.replace or location.assign', async () => {
		const real = Object.getOwnPropertyDescriptor(globalThis, 'location');
		const calls: string[] = [];
		Object.defineProperty(globalThis, 'location', {
			configurable: true,
			value: {
				assign: (to: string) => calls.push(`assign ${to}`),
				replace: (to: string) => calls.push(`replace ${to}`),
			},
		});
		try {
			await postLinkArgs('/x', {}, [], {
				fetch: answering({ redirect: '/a', replace: true }),
			});
			await postLinkArgs('/x', {}, [], {
				fetch: answering({ redirect: '/b' }),
			});
		} finally {
			if (real) Object.defineProperty(globalThis, 'location', real);
			else Reflect.deleteProperty(globalThis, 'location');
		}
		expect(calls).toEqual(['replace /a', 'assign /b']);
	});
});
