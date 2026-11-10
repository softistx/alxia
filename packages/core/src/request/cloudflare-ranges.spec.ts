import { expect, test } from 'bun:test';
import { alxia } from '../index';
import { cloudflareRanges, cloudflareRangesFetched } from './cloudflare-ranges';
import { trustProxy } from './trust-proxy';

const traefik = '172.16.0.0/12';
const from = (address: string) =>
	({ requestIP: () => ({ address }) }) as unknown as Bun.Server<unknown>;
const ipOf = async (trusted: readonly string[]) => {
	const app = alxia({ proxy: trustProxy({ trusted: [...trusted] }) }).get(
		'/',
		(ctx) => ctx.reply(200, { ip: ctx.ip ?? null }),
	);
	const response = await app.fetch(
		new Request('http://x/', {
			headers: { 'x-forwarded-for': '203.0.113.9, 104.16.0.1' },
		}),
		from('172.18.0.2'),
	);
	return ((await response.json()) as { ip: string | null }).ip;
};

test('the constant is frozen, dated, and every entry is a range trustProxy accepts', () => {
	expect(Object.isFrozen(cloudflareRanges)).toBe(true);
	expect(cloudflareRangesFetched).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	expect(cloudflareRanges.length).toBeGreaterThanOrEqual(20);
	expect(() => trustProxy({ trusted: [...cloudflareRanges] })).not.toThrow();
});

test('with the ranges the client is past the Cloudflare edge; without, the edge', async () => {
	expect(await ipOf([...cloudflareRanges, traefik])).toBe('203.0.113.9');
	expect(await ipOf([traefik])).toBe('104.16.0.1');
});
