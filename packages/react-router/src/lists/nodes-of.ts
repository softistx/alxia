/**
 * A connection as {@link nodesOf} reads it: its `edges`, each with a `node`.
 * Relay's other fields (`cursor`, `pageInfo`, `totalCount`) are accepted and
 * ignored, so an inline literal that carries them type-checks.
 */
export type EdgesConnection<Node> = {
	readonly edges?:
		| readonly (
				| { readonly node?: Node | null; readonly cursor?: unknown }
				| null
				| undefined
		  )[]
		| null;
	readonly pageInfo?: unknown;
	readonly totalCount?: unknown;
};

/**
 * The nodes of a GraphQL connection (`edges { node }`), in its order: `[]`
 * for a `null` or `undefined` connection (a refused or missing read) and for
 * a `null` or missing `edges`; a `null` edge or node is skipped. Always a new
 * array, so the caller may change it.
 */
export function nodesOf<Node>(
	connection: EdgesConnection<Node> | null | undefined,
): Node[] {
	const nodes: Node[] = [];
	for (const edge of connection?.edges ?? []) {
		const node = edge?.node;
		if (node !== null && node !== undefined) nodes.push(node);
	}
	return nodes;
}
