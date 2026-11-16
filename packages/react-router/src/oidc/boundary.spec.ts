import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, filesOf, importsOf } from '../../test/boundary';

describe('/oidc', () => {
	test('imports react-router and jose alone', async () => {
		const imports = await importsOf(join(DIST, 'oidc/index.js'));
		expect([...new Set(imports)].sort()).toEqual(['jose', 'react-router']);
	});

	test('shares no chunk with the main entry', async () => {
		const own = await filesOf(join(DIST, 'oidc/index.js'));
		const main = await filesOf(join(DIST, 'index.js'));
		expect([...own].filter((file) => main.has(file))).toEqual([]);
	});
});
