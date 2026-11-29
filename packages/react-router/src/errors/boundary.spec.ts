import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, filesOf, importsOf } from '../../test/boundary';

describe('/errors', () => {
	test('imports react and react-router alone: react comes through the required peer react-router, and useJsonFetcher reuses /fetcher`s promise', async () => {
		expect(
			[...new Set(await importsOf(join(DIST, 'errors/index.js')))].sort(),
		).toEqual(['react', 'react-router']);
	});

	test("never reaches /fetcher's entry: it takes the promise files alone", async () => {
		const files = await filesOf(join(DIST, 'errors/index.js'));
		expect(files.has(join(DIST, 'fetcher/index.js'))).toBe(false);
		const fetcher = await filesOf(join(DIST, 'fetcher/index.js'));
		// what /errors shares with /fetcher is the promise and answer chunks, two
		const shared = [...files].filter((file) => fetcher.has(file));
		expect(shared.length).toBeLessThanOrEqual(2);
	});
});
