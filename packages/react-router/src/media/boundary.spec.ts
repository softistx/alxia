import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, filesOf, importsOf } from '../../test/boundary';

describe('/media', () => {
	test('imports nothing: web APIs only, so it adds no peer', async () => {
		const imports = await importsOf(join(DIST, 'media/index.js'));
		expect(imports).toEqual([]);
	});

	test('shares no chunk with the main entry', async () => {
		const own = await filesOf(join(DIST, 'media/index.js'));
		const main = await filesOf(join(DIST, 'index.js'));
		expect([...own].filter((file) => main.has(file))).toEqual([]);
	});
});

describe('/media/client', () => {
	test('imports nothing: browser APIs only, so it is safe in the client bundle', async () => {
		const imports = await importsOf(join(DIST, 'media/client/index.js'));
		expect(imports).toEqual([]);
	});

	test('shares no chunk with the server entries', async () => {
		const own = await filesOf(join(DIST, 'media/client/index.js'));
		for (const entry of ['index.js', 'media/index.js']) {
			const other = await filesOf(join(DIST, entry));
			expect([...own].filter((file) => other.has(file))).toEqual([]);
		}
	});
});
