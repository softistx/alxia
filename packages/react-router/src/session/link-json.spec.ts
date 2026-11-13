import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { linksFor, PATH, posting } from '../../test/session/links';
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

	test('any other response is returned as it is', () => {
		const response = new Response('x', { status: 400 });
		expect(handOver(response)).toBe(response);
	});
});

describe('handingOver', () => {
	const schema = z.object({ token: z.string().max(10) });

	test('the 302 linkArgs throws for a refused token reaches a fetch caller as data', async () => {
		const action = handingOver(({ request }: { request: Request }) =>
			links.linkArgs(schema, request, PATH),
		);
		const out = await action({
			request: posting(undefined, { token: 'x'.repeat(201) }),
		});
		expect(out).toBeInstanceOf(Response);
		expect((out as Response).status).toBe(200);
		expect(await (out as Response).json()).toEqual({
			redirect: `${PATH}?state=invalid`,
		});
	});

	test('a value is passed through and a thrown error rethrown', async () => {
		expect(await handingOver(() => 5)()).toBe(5);
		await expect(
			handingOver(() => {
				throw new Error('boom');
			})(),
		).rejects.toThrow('boom');
	});
});
