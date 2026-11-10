import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, importsOf } from '../../test/boundary';

describe('/fetcher', () => {
	test('imports react and react-router alone, whatever it reuses of /errors', async () => {
		expect(
			[...new Set(await importsOf(join(DIST, 'fetcher/index.js')))].sort(),
		).toEqual(['react', 'react-router']);
	});
});
