import { expect, test } from 'bun:test';

// `@alxia/graphql` keeps a copy of ipv6-network.ts (it names no sibling at
// runtime); this spec, and the one beside the copy, hold the two equal.
test('ipv6-network.ts is the same file as @alxia/graphql’s copy', async () => {
	const here = await Bun.file(
		new URL('./ipv6-network.ts', import.meta.url),
	).text();
	const there = await Bun.file(
		new URL(
			'../../graphql/src/field-rate-limit/ipv6-network.ts',
			import.meta.url,
		),
	).text();
	expect(here).toBe(there);
});
