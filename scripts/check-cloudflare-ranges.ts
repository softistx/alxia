#!/usr/bin/env bun
/**
 * Fails when `cloudflareRanges` (packages/core/src/request/cloudflare-ranges.ts)
 * differs from the lists Cloudflare publishes. Runs nightly (nightly.yml),
 * never on a pull request.
 *
 *   bun scripts/check-cloudflare-ranges.ts
 */
import { cloudflareRanges } from '../packages/core/src/request/cloudflare-ranges';

const SOURCES = [
	'https://www.cloudflare.com/ips-v4',
	'https://www.cloudflare.com/ips-v6',
];

/** The ranges of a published list: one per line, blanks dropped. */
export function parseList(text: string): string[] {
	return text
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
}

/** What differs between the constant and the published ranges. */
export function drift(
	constant: readonly string[],
	published: readonly string[],
) {
	return {
		added: published.filter((range) => !constant.includes(range)),
		removed: constant.filter((range) => !published.includes(range)),
	};
}

if (import.meta.main) {
	const published = (
		await Promise.all(
			SOURCES.map(async (url) => {
				const response = await fetch(url);
				if (!response.ok) throw new Error(`${url}: ${response.status}`);
				return parseList(await response.text());
			}),
		)
	).flat();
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
