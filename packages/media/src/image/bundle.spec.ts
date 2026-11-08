/**
 * An app that bundles its server (`bun build`, as the alxia templates do)
 * carries `@softistx/image` in the bundle: the subpath imports it by a
 * literal specifier the bundler follows, never by a computed one.
 */
import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = await mkdtemp(join(tmpdir(), 'media-image-bundle-'));
afterAll(() => rm(out, { recursive: true, force: true }));

describe('a bundled app', () => {
	test('includes @softistx/image, and runs from outside node_modules', async () => {
		const entry = join(out, 'app.ts');
		await Bun.write(
			entry,
			`import { withImageRendition } from ${JSON.stringify(join(import.meta.dir, 'index.ts'))};
console.log(JSON.stringify(withImageRendition({ sizes: [64] }).sizes));`,
		);
		const built = await Bun.build({
			entrypoints: [entry],
			outdir: join(out, 'dist'),
			target: 'bun',
		});
		expect(built.success).toBe(true);
		const text = await Bun.file(join(out, 'dist/app.js')).text();
		expect(text).toContain('defineImageSet');
		expect(text).not.toMatch(/(import|require)\(["']@softistx\/image["']\)/);
		const run = Bun.spawnSync([process.execPath, join(out, 'dist/app.js')], {
			cwd: out,
			timeout: 15_000,
		});
		expect(
			{ exitCode: run.exitCode, stdout: run.stdout.toString().trim() },
			run.stderr.toString(),
		).toEqual({ exitCode: 0, stdout: '["64"]' });
	});
});
