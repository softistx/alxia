#!/usr/bin/env bun
/**
 * Fails when `cloudflareRanges` (packages/core/src/request/cloudflare-ranges.ts)
 * differs from the lists Cloudflare publishes. Runs nightly (nightly.yml),
 * never on a pull request. Exit 1 is drift; exit 2 is a list that could not
 * be fetched or read, which says nothing about the constant.
 *
 * The comparison is on canonical lowercase text: IPv6 ranges are lowercased
 * on both sides, and the constant is written the way Cloudflare publishes it.
 *
 *   bun scripts/check-cloudflare-ranges.ts
 */
import { cloudflareRanges } from '../packages/core/src/request/cloudflare-ranges';

const SOURCES = [
	'https://www.cloudflare.com/ips-v4',
	'https://www.cloudflare.com/ips-v6',
];

const CIDR =
	/^(?:\d{1,3}(?:\.\d{1,3}){3}\/\d{1,2}|[0-9a-f:]+:[0-9a-f:]*\/\d{1,3})$/i;

export type Fetch = (
	url: string,
	init: { signal: AbortSignal },
) => Promise<Response>;

/** The ranges of a published list: one per line, blanks dropped, lowercased. */
export function parseList(text: string): string[] {
	return text
		.split(/\r?\n/)
		.map((line) => line.trim().toLowerCase())
		.filter(Boolean);
}

/** What differs between the constant and the published ranges, lowercased. */
export function drift(
	constant: readonly string[],
	published: readonly string[],
) {
	const have = constant.map((range) => range.toLowerCase());
	const want = published.map((range) => range.toLowerCase());
	return {
		added: want.filter((range) => !have.includes(range)),
		removed: have.filter((range) => !want.includes(range)),
	};
}

/** One list, fetched with a 15 s timeout and one retry; throws "fetch failed" on any fault. */
export async function fetchList(
	url: string,
	fetcher: Fetch = fetch,
): Promise<string[]> {
	let failure = 'unknown';
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const response = await fetcher(url, {
				signal: AbortSignal.timeout(15_000),
			});
			if (!response.ok) throw new Error(`status ${response.status}`);
			const ranges = parseList(await response.text());
			if (ranges.length === 0) throw new Error('the list is empty');
			const bad = ranges.find((range) => !CIDR.test(range));
			if (bad !== undefined) throw new Error(`"${bad}" is not a CIDR range`);
			return ranges;
		} catch (error) {
			failure = error instanceof Error ? error.message : String(error);
		}
	}
	throw new Error(`fetch failed: ${url}: ${failure}`);
}

if (import.meta.main) {
	let published: string[];
	try {
		published = (
			await Promise.all(SOURCES.map((url) => fetchList(url)))
		).flat();
	} catch (error) {
		console.error(
			`could not fetch Cloudflare's lists: ${error instanceof Error ? error.message : error}`,
		);
		process.exit(2);
	}
	const { added, removed } = drift(cloudflareRanges, published);
	if (added.length === 0 && removed.length === 0) {
		console.log(
			`cloudflareRanges matches Cloudflare's lists (${published.length} ranges)`,
		);
	} else {
		console.error(
			'cloudflareRanges is stale. Update packages/core/src/request/cloudflare-ranges.ts and its date.',
		);
		for (const range of added) console.error(`  + ${range}`);
		for (const range of removed) console.error(`  - ${range}`);
		process.exit(1);
	}
}
