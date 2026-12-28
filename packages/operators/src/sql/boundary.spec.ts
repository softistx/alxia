import { describe, expect, it } from 'bun:test';
import { reachedImports } from '../../test/imports';

describe('the ./sql entry point', () => {
	it('reaches nothing of MongoDB, types included', () => {
		const found = reachedImports(`${import.meta.dir}/index.ts`);
		expect(
			found.filter((name) => /^(mongodb|@softistx\/mongo)(\/|$)/.test(name)),
		).toEqual([]);
		expect(found).toContain('@softistx/sql');
	});
});
