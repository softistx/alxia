import { describe, expect, test } from 'bun:test';
import { mongoRegistry, openCore, tenantWiring, unique } from '../test/harness';
import { createTenantDatabases, perOrganization } from '.';

async function parts() {
	const core = await openCore();
	const configure = await tenantWiring();
	return {
		base: {
			core,
			registry: mongoRegistry(core),
			membership: async () => 'admin' as const,
		},
		configure,
		databases: createTenantDatabases({ database: unique('org_'), configure }),
	};
}

describe('perOrganization options', () => {
	test('refuse a naming, a size or a wiring next to `databases`', async () => {
		const { base, databases, configure } = await parts();
		const conflict = /`databases` carries its own naming and wiring/;
		expect(() =>
			// @ts-expect-error `database` next to `databases`
			perOrganization({ ...base, databases, database: 'other_' }),
		).toThrow(conflict);
		expect(() =>
			// @ts-expect-error `size` next to `databases`
			perOrganization({ ...base, databases, size: 5 }),
		).toThrow(conflict);
		expect(() =>
			// @ts-expect-error `configure` next to `databases`
			perOrganization({ ...base, databases, configure }),
		).toThrow(conflict);
		expect(() =>
			// @ts-expect-error an empty `database` is still a `database`
			perOrganization({ ...base, databases, database: '' }),
		).toThrow(conflict);
	});

	test('need `databases`, or `database` and `configure`', async () => {
		const { base, configure } = await parts();
		const needs = /needs either `databases`, or `database` and `configure`/;
		// @ts-expect-error none of them
		expect(() => perOrganization({ ...base })).toThrow(needs);
		// @ts-expect-error `configure` is missing
		expect(() => perOrganization({ ...base, database: 'a_' })).toThrow(needs);
		// @ts-expect-error `database` is missing
		expect(() => perOrganization({ ...base, configure })).toThrow(needs);
	});
});
