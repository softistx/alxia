import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, filesOf, importsOf } from '../../test/boundary';

describe('/mcp', () => {
	test('imports @alxia/core and @alxia/proxy alone', async () => {
		const imports = await importsOf(join(DIST, 'mcp/index.js'));
		expect(imports.sort()).toEqual(['@alxia/core', '@alxia/proxy']);
	});

	test('shares no chunk with the main entry', async () => {
		const own = await filesOf(join(DIST, 'mcp/index.js'));
		const main = await filesOf(join(DIST, 'index.js'));
		expect([...own].filter((file) => main.has(file))).toEqual([]);
	});
});
