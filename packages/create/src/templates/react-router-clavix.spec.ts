import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { $ } from 'bun';
import { expectSpecPasses, useFixture } from '../../test/project';
import { copyTemplate } from '../copy';
import { alxiaRanges } from '../versions';

const dir = useFixture('react-router', 'clavix');

const written = async () =>
	copyTemplate(
		'react-router',
		'my-web',
		await alxiaRanges(),
		undefined,
		undefined,
		'clavix',
	);

const plain = async () =>
	copyTemplate('react-router', 'my-web', await alxiaRanges());

describe('the react-router template with --auth clavix', () => {
	test('its manifest adds jose and the Bun types and a test script, and keeps the rest', async () => {
		const { manifest } = await written();
		const base = await plain();
		expect(manifest.dependencies).toEqual({
			...base.manifest.dependencies,
			jose: '^6.2.0',
		});
		expect(manifest.devDependencies?.['@types/bun']).toBeDefined();
		expect(manifest['scripts']).toEqual({
			...(base.manifest['scripts'] as object),
			test: 'bun test ./app',
		});
	});

	test('it replaces only app/routes.ts and app/routes/home.tsx of the template', async () => {
		const { files } = await written();
		const base = await plain();
		const changed: string[] = [];
		for (const [path, file] of Object.entries(base.files)) {
			if ((await files[path]?.text()) !== (await file.text()))
				changed.push(path);
		}
		expect(changed.sort()).toEqual(['app/routes.ts', 'app/routes/home.tsx']);
		expect(Object.keys(files)).toEqual(
			expect.arrayContaining([
				'.env.example',
				'app/clavix.server.ts',
				'app/routes/sign-in.tsx',
				'app/routes/auth/clavix-start.ts',
				'app/routes/auth/clavix-callback.ts',
				'app/routes/auth/sign-out.ts',
				'app/routes/media-account-picture.ts',
			]),
		);
		expect(Object.keys(files)).not.toContain('overrides.json');
		expect(Object.keys(files)).not.toContain('package.merge.json');
	});

	test('its .env.example names every variable the app reads and holds no secret value', async () => {
		const { files } = await written();
		const example = (await files['.env.example']?.text()) ?? '';
		for (const name of [
			'APP_ORIGIN',
			'API_PUBLIC_URL',
			'CLAVIX_SCOPE',
			'CLAVIX_ISSUER',
			'CLAVIX_CLIENT_ID',
			'CLAVIX_SESSION_SECRET_FILE',
			'CLAVIX_CLIENT_SECRET_FILE',
		])
			expect(example).toMatch(new RegExp(`^(# )?${name}=`, 'm'));
		expect(example).not.toMatch(/^CLAVIX_(SESSION|CLIENT)_SECRET=/m);
	});

	test('its routes register the sign-in, the Clavix start and callback, the sign-out and the account picture', async () => {
		const { files } = await written();
		const routes = (await files['app/routes.ts']?.text()) ?? '';
		for (const path of [
			'"sign-in"',
			'"auth/clavix"',
			'"auth/clavix/callback"',
			'"sign-out"',
			'"media/accounts/:accountId/picture"',
		])
			expect(routes).toContain(path);
	});

	test('bun run check:ci passes on the project, skipping what react-router generates', async () => {
		// The generated output is faked, unformatted: verify:templates runs
		// the same check after the real typegen and build.
		const unformatted = "export  const   x = 'generated'  ;\n";
		await Bun.write(
			join(dir, '.react-router/types/app/+types/root.ts'),
			unformatted,
		);
		await Bun.write(join(dir, 'build/server/index.js'), unformatted);
		const result = await $`${process.execPath} run check:ci --colors=off`
			.cwd(dir)
			.nothrow()
			.quiet();
		const output = `${result.stdout}${result.stderr}`;
		expect(output).not.toMatch(/Found \d+ (error|warning|info)/);
		expect(output).toMatch(/Checked \d+ files/);
		expect(result.exitCode).toBe(0);
	});

	// Its own specs: start (PAR), callback, sign-out, the landing and the picture.
	test(
		'its specs pass with a fake environment and a fake issuer',
		() => expectSpecPasses(dir, 10),
		60_000,
	);
});
