import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, importsOf } from '../../../test/boundary';

describe('/clavix/react', () => {
	test('imports react and @softistx/material alone', async () => {
		const imports = await importsOf(join(DIST, 'clavix/react/index.js'));
		expect([...new Set(imports)].sort()).toEqual([
			'@softistx/material/components',
			'react',
		]);
	});
});
