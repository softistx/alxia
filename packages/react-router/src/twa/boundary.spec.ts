import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, filesOf, importsOf } from '../../test/boundary';

describe('/twa', () => {
	test('imports @softistx/alxia only', async () => {
		const imports = await importsOf(join(DIST, 'twa/index.js'));
		expect(imports.filter((name) => name !== '@softistx/alxia')).toEqual([]);
	});

	test('shares no chunk with the main entry', async () => {
		const own = await filesOf(join(DIST, 'twa/index.js'));
		const main = await filesOf(join(DIST, 'index.js'));
		expect([...own].filter((file) => main.has(file))).toEqual([]);
	});
});
