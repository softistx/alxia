import { describe, expect, test } from 'bun:test';
import { nodesOf } from './nodes-of';

type Item = { id: string };

describe('nodesOf', () => {
	test("returns the connection's nodes in order", () => {
		const items: Item[] = nodesOf({
			edges: [
				{ node: { id: 'a' } },
				{ node: { id: 'b' } },
				{ node: { id: 'c' } },
			],
		});
		expect(items).toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
	});

	test('answers [] for a null or undefined connection', () => {
		const missing: { edges: { node: Item }[] } | null | undefined = null;
		const none: Item[] = nodesOf(missing);
		expect(none).toEqual([]);
		expect(nodesOf(undefined)).toEqual([]);
	});

	test('answers [] for an empty, null or missing edges list', () => {
		expect(nodesOf({ edges: [] })).toEqual([]);
		expect(nodesOf({ edges: null })).toEqual([]);
		expect(nodesOf({})).toEqual([]);
	});

	test('skips a null edge and a null node, keeping the order', () => {
		const items: Item[] = nodesOf<Item>({
			edges: [
				{ node: { id: 'a' } },
				null,
				{ node: null },
				undefined,
				{ node: { id: 'b' } },
			],
		});
		expect(items).toEqual([{ id: 'a' }, { id: 'b' }]);
	});

	test('takes a readonly connection and returns a fresh array', () => {
		const connection: { readonly edges: readonly { readonly node: Item }[] } = {
			edges: [{ node: { id: 'a' } }],
		};
		const items = nodesOf(connection);
		items.push({ id: 'b' });
		expect(connection.edges).toHaveLength(1);
	});

	test('infers the node type from the connection', () => {
		const data: { items: { edges: { node: Item | null }[] } | null } = {
			items: { edges: [{ node: { id: 'a' } }] },
		};
		const items: Item[] = nodesOf(data.items);
		// @ts-expect-error a node has no `name`
		items[0]?.name;
		expect(items).toEqual([{ id: 'a' }]);
	});

	test("accepts Relay's cursor, pageInfo and totalCount in a literal", () => {
		const items: Item[] = nodesOf({
			edges: [{ cursor: 'c1', node: { id: 'a' } }],
			pageInfo: { hasNextPage: false, endCursor: 'c1' },
			totalCount: 1,
		});
		expect(items).toEqual([{ id: 'a' }]);
	});

	test('refuses what is not an edges connection, at compile time', () => {
		const list: Item[] = [{ id: 'a' }];
		// @ts-expect-error an array is not a connection
		nodesOf(list);
		// @ts-expect-error a `nodes` connection is read as `connection?.nodes ?? []`
		nodesOf({ nodes: list });
		// @ts-expect-error an edge holds its item under `node`
		nodesOf({ edges: [{ id: 'a' }] });
		// @ts-expect-error a number is not a connection
		nodesOf(1);
	});
});
