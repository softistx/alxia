import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, filesOf, importsOf } from '../../test/boundary';

/** The `src/fetcher/*` files a chunk was built from, by its sourcemap. */
async function fetcherSources(file: string) {
	const map = Bun.file(`${file}.map`);
	if (!(await map.exists()))
		throw new Error(`needs dist sourcemaps (${file}.map missing)`);
	const { sources } = (await map.json()) as { sources: string[] };
	return sources
		.map((source) => source.replace(/^(\.\.\/)+/, ''))
		.filter((source) => /(^|\/)src\/fetcher\//.test(source))
		.map((source) => source.replace(/^.*src\/fetcher\//, ''));
}

describe('/errors', () => {
	test("imports react and react-router alone: react comes through the required peer react-router, and useJsonFetcher reuses /fetcher's promise files", async () => {
		expect(
			[...new Set(await importsOf(join(DIST, 'errors/index.js')))].sort(),
		).toEqual(['react', 'react-router']);
	});

	test("is built from /fetcher's promise and answer files alone", async () => {
		const files = await filesOf(join(DIST, 'errors/index.js'));
		expect(files.has(join(DIST, 'fetcher/index.js'))).toBe(false);
		const sources = new Set<string>();
		for (const file of files)
			for (const source of await fetcherSources(file)) sources.add(source);
		expect(sources.size).toBeGreaterThan(0);
		for (const source of sources) {
			expect(['use-fetcher-promise.ts', 'use-fetcher-answer.ts']).toContain(
				source,
			);
		}
	});
});
