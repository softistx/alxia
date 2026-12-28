import { describe, expect, it } from 'bun:test';
import { reachedImports } from '../test/imports';

describe('the root entry point', () => {
	it('reaches no database client, types included', () => {
		const found = reachedImports(`${import.meta.dir}/index.ts`);
		expect(found.filter((name) => name.startsWith('@softistx/sql'))).toEqual(
			[],
		);
		expect(found).toContain('@softistx/mongo');
	});
});
