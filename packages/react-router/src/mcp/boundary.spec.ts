import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, filesOf, importsOf } from '../../test/boundary';

describe('/mcp', () => {
	test('imports @softistx/alxia and @softistx/alxia-proxy alone', async () => {
		const imports = await importsOf(join(DIST, 'mcp/index.js'));
		expect(imports.sort()).toEqual([
			'@softistx/alxia',
			'@softistx/alxia-proxy',
		]);
	});

	test('shares no chunk with the main entry', async () => {
		const own = await filesOf(join(DIST, 'mcp/index.js'));
		const main = await filesOf(join(DIST, 'index.js'));
		expect([...own].filter((file) => main.has(file))).toEqual([]);
	});
});
