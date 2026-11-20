/** `app.bodyLimitInForce`: the `bodyLimit()` where the next route is declared, read without declaring one. */
import { describe, expect, test } from 'bun:test';
import { alxia } from './alxia';

describe('bodyLimitInForce', () => {
	test('is undefined until a bodyLimit() is declared, then its value', () => {
		const app = alxia();
		expect(app.bodyLimitInForce).toBeUndefined();
		expect(app.bodyLimit(8).bodyLimitInForce).toBe(8);
		expect(app.routes).toHaveLength(0);
	});

	test('a group sees the limit it inherits, and its own after', () => {
		const seen: (number | undefined)[] = [];
		alxia()
			.bodyLimit(4)
			.group('/g', (g) => {
				seen.push(g.bodyLimitInForce);
				g.bodyLimit(2);
				seen.push(g.bodyLimitInForce);
				return g;
			});
		expect(seen).toEqual([4, 2]);
	});

	test('an inherited 0 is read as 0', () => {
		expect(alxia().bodyLimit(0).bodyLimitInForce).toBe(0);
	});
});
