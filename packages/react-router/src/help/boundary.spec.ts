import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, importsOf } from '../../test/boundary';

describe('/help', () => {
	test('imports react and react-router alone', async () => {
		expect(
			[...new Set(await importsOf(join(DIST, 'help/index.js')))].sort(),
		).toEqual(['react', 'react-router']);
	});
});
