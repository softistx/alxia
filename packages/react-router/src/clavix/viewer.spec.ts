import { describe, expect, test } from 'bun:test';
import { get, setup, signIn } from '../../test/clavix/setup';
import { isExpiredAnswer } from './send';

const asked = async (promise: Promise<unknown>) =>
	(await promise.then(
		() => undefined,
		(error: unknown) => error,
	)) as Response;

describe('viewer', () => {
	test('no session is null and the app’s query never runs', async () => {
		const { clavix } = setup();
		let ran = 0;
		const viewer = await clavix.viewer(get('/'), async () => {
			ran += 1;
			return { id: 1 };
		});
		expect(viewer).toBeNull();
		expect(ran).toBe(0);
	});

	test('the query runs once per request, with the request’s send', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/orders', { headers: { cookie } });
		let ran = 0;
		const load = async (send: (url: string) => Promise<Response>) => {
			ran += 1;
			await send(s.clavix.apiUrl());
			return { id: 1 };
		};
		expect(await s.clavix.viewer(request, load)).toEqual({ id: 1 });
		expect(await s.clavix.viewer(request, load)).toEqual({ id: 1 });
		expect(ran).toBe(1);
		expect(s.reached).toHaveLength(1);
	});

	test('another load on the same request is run, not handed the first result', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/orders', { headers: { cookie } });
		expect(await s.clavix.viewer(request, async () => ({ id: 1 }))).toEqual({
			id: 1,
		});
		expect(await s.clavix.viewer(request, async () => ({ id: 2 }))).toEqual({
			id: 2,
		});
	});

	test('an ended session throws the answer, even when the client swallowed the error', async () => {
		const s = setup({ neverSatisfied: true, refreshFails: true });
		const { cookie } = await signIn(s);
		const swallowing = async (send: (url: string) => Promise<Response>) => {
			try {
				await send(s.clavix.apiUrl());
			} catch {
				return { id: 'null-on-error' };
			}
			return null;
		};
		const answer = await asked(
			s.clavix.viewer(get('/orders', { headers: { cookie } }), swallowing),
		);
		expect(isExpiredAnswer(answer)).toBe(true);
		expect(answer.headers.get('location')).toBe(
			`/sign-in?next=${encodeURIComponent('/orders')}&expired=1`,
		);
	});

	test('another error is rethrown and not kept', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/', { headers: { cookie } });
		await expect(
			s.clavix.viewer(request, async () => {
				throw new Error('boom');
			}),
		).rejects.toThrow('boom');
		expect(await s.clavix.viewer(request, async () => ({ id: 2 }))).toEqual({
			id: 2,
		});
	});
});
