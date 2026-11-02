/** `unchecked`: a status `responds` allows, whose body the app checks itself. */
import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { alxia } from '../app/alxia';
import { responds } from '../app/validate';
import { problem } from '../reply/problem';
import { unchecked } from './unchecked';

const Item = z.object({ id: z.number() });

describe('unchecked', () => {
	test('declares a status without checking its body', async () => {
		const app = alxia().get(
			'/items',
			responds({ 200: Item, 400: unchecked, 429: unchecked }),
			({ query, reply }) =>
				query['ok'] === undefined
					? reply(400, { anything: ['goes', 1, null] })
					: reply(200, { id: 1 }),
		);
		const refused = await app.request('/items');
		expect(refused.status).toBe(400);
		expect(await refused.json()).toEqual({ anything: ['goes', 1, null] });
		expect((await app.request('/items?ok=1')).status).toBe(200);
	});

	test('lets a problem document through a status it declares', async () => {
		const app = alxia().get(
			'/items',
			responds({ 200: Item, 400: unchecked }),
			() => problem({ status: 400, detail: 'no' }) as never,
		);
		expect((await app.request('/items')).status).toBe(400);
	});

	test('still refuses a status left out', async () => {
		const app = alxia().get('/items', responds({ 200: Item }), (() =>
			problem({ status: 400, detail: 'no' })) as never);
		expect((await app.request('/items')).status).toBe(500);
	});
});
