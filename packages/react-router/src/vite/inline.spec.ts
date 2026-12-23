import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { DIST, filesOf, importsOf } from '../../test/boundary';
import { alxia } from './index';
import { inlineAliases, inlinedFile } from './inline';

describe('inlinedFile', () => {
	test('names the files of /entry, /document and /clavix/react', () => {
		expect(inlinedFile('@softistx/alxia-react-router/entry')).toMatch(
			/entry[\\/]index\.js$/,
		);
		expect(inlinedFile('@softistx/alxia-react-router/document')).toMatch(
			/document[\\/]index\.js$/,
		);
		expect(inlinedFile('@softistx/alxia-react-router/clavix/react')).toMatch(
			/clavix[\\/]react[\\/]index\.js$/,
		);
	});

	test('nothing else', () => {
		expect(inlinedFile('@softistx/alxia-react-router')).toBeUndefined();
		expect(inlinedFile('react-router')).toBeUndefined();
	});
});

describe('every subpath that reads a context of the app', () => {
	/** Whether what `entry` reaches imports material or creates a React context. */
	async function needsInlining(entry: string): Promise<boolean> {
		const imports = await importsOf(entry);
		if (imports.some((id) => id.startsWith('@softistx/material'))) return true;
		for (const file of await filesOf(entry)) {
			const source = await Bun.file(file).text();
			if (
				/import\s*\{[^}]*\bcreateContext\b[^}]*\}\s*from\s*"react"/.test(source)
			) {
				return true;
			}
		}
		return false;
	}

	test('is inlined', async () => {
		const { exports } = await Bun.file(join(DIST, '../package.json')).json();
		const needing: string[] = [];
		for (const [key, value] of Object.entries(
			exports as Record<string, string | { import: string }>,
		)) {
			if (typeof value === 'string') continue;
			const entry = join(DIST, '..', value.import);
			if (await needsInlining(entry)) {
				needing.push(`@softistx/alxia-react-router${key.slice(1)}`);
			}
		}
		// The scan sees both reasons: a context of the package, and material.
		expect(needing).toContain('@softistx/alxia-react-router/document');
		expect(needing).toContain('@softistx/alxia-react-router/clavix/react');
		expect(needing.filter((id) => inlinedFile(id) === undefined)).toEqual([]);
	});
});

describe('inlineAliases', () => {
	test('aliases each inlined subpath to itself, nothing else', () => {
		expect(inlineAliases().resolve.alias).toEqual([
			{
				find: '@softistx/alxia-react-router/entry',
				replacement: '@softistx/alxia-react-router/entry',
			},
			{
				find: '@softistx/alxia-react-router/document',
				replacement: '@softistx/alxia-react-router/document',
			},
			{
				find: '@softistx/alxia-react-router/clavix/react',
				replacement: '@softistx/alxia-react-router/clavix/react',
			},
		]);
	});

	test('alxia() returns them under serve only', () => {
		const plugin = alxia();
		const hook = plugin.config as (
			config: object,
			env: { command: string; mode: string },
		) => { resolve?: { alias?: unknown[] } } | undefined;
		const meta = { meta: {} };
		const serve = hook.call(
			meta,
			{},
			{ command: 'serve', mode: 'development' },
		);
		expect(serve?.resolve?.alias).toHaveLength(3);
		const built = hook.call(meta, {}, { command: 'build', mode: 'production' });
		expect(built?.resolve).toBeUndefined();
	});
});
