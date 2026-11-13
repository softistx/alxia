import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { linksFor, PATH } from '../../test/session/links';
import { handingOver, handOver } from './index';

const { links } = linksFor();

describe('handOver', () => {
	test('a redirect becomes { redirect } with the cookies kept', async () => {
		const out = handOver(
			new Response(null, {
				status: 302,
				headers: { location: '/sign-in', 'set-cookie': 'a=b' },
			}),
		);
		expect(out.status).toBe(200);
		expect(out.headers.get('location')).toBeNull();
		expect(out.headers.get('set-cookie')).toBe('a=b');
		expect(await out.json()).toEqual({ redirect: '/sign-in' });
	});

	test('replace() is kept, and the body headers are dropped', async () => {
		const out = handOver(
			new Response(null, {
				status: 302,
				headers: {
					location: '/x',
					'x-remix-replace': 'true',
					'content-length': '0',
					'content-type': 'text/html',
					'content-encoding': 'gzip',
					'x-remix-reload-document': 'true',
				},
			}),
		);
		expect(await out.json()).toEqual({ redirect: '/x', replace: true });
		for (const name of [
			'content-length',
			'content-encoding',
			'x-remix-replace',
			'x-remix-reload-document',
		]) {
			expect(out.headers.get(name)).toBeNull();
		}
		expect(out.headers.get('content-type')).toContain('application/json');
	});

	test('a 3xx with no Location passes through', () => {
		const response = new Response(null, { status: 304 });
		expect(handOver(response)).toBe(response);
	});

	test('any other response is returned as it is', () => {
		const response = new Response('x', { status: 400 });
		expect(handOver(response)).toBe(response);
	});
});

describe('handingOver', () => {
	const schema = z.object({ token: z.string().max(10) });
	const post = (token: string, wanted = true) =>
		new Request(`http://localhost${PATH}?token=secret`, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				...(wanted ? { 'x-alxia-link': 'json' } : {}),
			},
			body: JSON.stringify({ token }),
		});
	const action = handingOver(({ request }: { request: Request }) =>
		links.linkArgs(schema, request, PATH),
	);

	test('the 302 linkArgs throws for a refused token reaches a fetch caller as data', async () => {
		const out = (await action({ request: post('x'.repeat(201)) })) as Response;
		expect(out.status).toBe(200);
		expect(await out.json()).toEqual({
			redirect: `${PATH}?state=invalid`,
			replace: true,
		});
	});

	test('without the marker the thrown redirect is kept', async () => {
		const thrown = await action({
			request: post('x'.repeat(201), false),
		}).catch((e: unknown) => e);
		expect((thrown as Response).status).toBe(302);
	});

	test('a native form post keeps its redirect', async () => {
		const form = new Request(`http://localhost${PATH}?token=secret`, {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: 'token=abc',
		});
		const thrown = await action({ request: form }).catch((e: unknown) => e);
		expect((thrown as Response).status).toBe(302);
		expect((thrown as Response).headers.get('location')).toBeTruthy();
	});

	test('a returned redirect is handed over too', async () => {
		const out = (await handingOver((_: { request: Request }) =>
			Response.redirect('http://localhost/next', 302),
		)({ request: post('a') })) as Response;
		expect(out.status).toBe(200);
		expect(await out.json()).toEqual({ redirect: 'http://localhost/next' });
	});

	test('an action that does not take a request is a type error', () => {
		// @ts-expect-error the action must take { request }
		handingOver((_: { other: 1 }) => 1);
	});

	test('a value is passed through and a thrown error rethrown', async () => {
		expect(
			await handingOver((_: { request: Request }) => 5)({ request: post('a') }),
		).toBe(5);
		await expect(
			handingOver((_: { request: Request }) => {
				throw new Error('boom');
			})({ request: post('a') }),
		).rejects.toThrow('boom');
	});
});
