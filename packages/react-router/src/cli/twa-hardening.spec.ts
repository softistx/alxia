import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
	chmod,
	mkdir,
	mkdtemp,
	readFile,
	rm,
	writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MANIFEST_PATH } from '../pwa/model/manifest';
import { twaBuild } from './twa-build';
import { parseTwaConfig } from './twa-config';
import { resolveKeytool } from './twa-keytool';
import type { Runner } from './twa-runner';

const FINGERPRINT = Array.from({ length: 32 }, (_, i) =>
	i.toString(16).padStart(2, '0').toUpperCase(),
).join(':');
const WEB_MANIFEST = {
	name: 'Example App',
	theme_color: '#6750a4',
	background_color: '#fffbfe',
	icons: [{ src: '/pwa-512x512.png', sizes: '512x512' }],
};
const CONFIG = {
	packageId: 'com.example.app',
	host: 'app.example.com',
	manifest: 'manifest.json',
	appVersionName: '1.0.0',
	appVersionCode: 1,
	keystore: {
		file: '.secrets/upload.keystore',
		alias: 'upload',
		storePasswordFile: '.secrets/store.pass',
		keyPasswordFile: '.secrets/key.pass',
	},
};

function fake() {
	const argvs: (readonly string[])[] = [];
	const runner: Runner = async (argv) => {
		argvs.push(argv);
		return {
			code: 0,
			stdout: argv[1] === '-list' ? `SHA256: ${FINGERPRINT}` : '',
		};
	};
	return { runner, argvs };
}

describe('twa command hardening', () => {
	let root: string;
	const say = () => {};
	const run = (options = {}, runner: Runner = fake().runner) =>
		twaBuild(root, { home: root, ...options }, runner, say);
	const config = (extra: object) =>
		writeFile(
			join(root, 'twa.config.json'),
			JSON.stringify({ ...CONFIG, ...extra }),
		);

	beforeEach(async () => {
		root = await mkdtemp(join(tmpdir(), 'alxia-twa-h-'));
		await mkdir(join(root, '.secrets'));
		await writeFile(join(root, 'manifest.json'), JSON.stringify(WEB_MANIFEST));
		for (const [file, text] of [
			['upload.keystore', 'k'],
			['store.pass', 's'],
			['key.pass', 'p'],
		] as const) {
			await writeFile(join(root, '.secrets', file), text);
			await chmod(join(root, '.secrets', file), 0o600);
		}
		await config({});
	});
	afterEach(() => rm(root, { recursive: true, force: true }));

	describe('directory', () => {
		test.each([['.'], ['./'], ['..'], ['../elsewhere'], ['/tmp/android']])(
			'refuses %s: Bubblewrap would delete files there',
			async (directory) => {
				await config({ directory });
				const { runner, argvs } = fake();
				await expect(run({}, runner)).rejects.toThrow('inside the app');
				expect(argvs).toEqual([]);
			},
		);

		test('refuses any non-empty folder Bubblewrap did not generate', async () => {
			await mkdir(join(root, 'android'));
			await writeFile(join(root, 'android/notes.txt'), 'mine');
			await expect(run()).rejects.toThrow('is not empty');
			await rm(join(root, 'android/notes.txt'));
			await mkdir(join(root, 'android/app'), { recursive: true });
			const { runner, argvs } = fake();
			await expect(run({}, runner)).rejects.toThrow('manifest-checksum.txt');
			expect(argvs).toEqual([]);
		});

		test('accepts a folder Bubblewrap generated before', async () => {
			await mkdir(join(root, 'android/app'), { recursive: true });
			await writeFile(join(root, 'android/manifest-checksum.txt'), 'x');
			await run();
		});
	});

	describe('web manifest', () => {
		test.each([
			['name', { name: undefined }],
			['theme_color', { theme_color: 3 }],
			['background_color', { background_color: undefined }],
			['icons', { icons: undefined }],
			['icons[0]', { icons: [{ src: '/a.png' }] }],
		])('names the invalid field %s', async (field, patch) => {
			await writeFile(
				join(root, 'manifest.json'),
				JSON.stringify({ ...WEB_MANIFEST, ...patch }),
			);
			const failure = run();
			await expect(failure).rejects.toThrow(`"${field}"`);
			await expect(failure).rejects.not.toThrow(TypeError);
		});

		test('refuses a manifest that is not an object', async () => {
			await writeFile(join(root, 'manifest.json'), '[]');
			await expect(run()).rejects.toThrow('must be a JSON object');
		});
	});

	describe('manifest fetched from the site', () => {
		beforeEach(async () => {
			const { manifest: _unused, ...rest } = CONFIG;
			await writeFile(join(root, 'twa.config.json'), JSON.stringify(rest));
		});
		const answer = (status: number, body: string) => {
			const urls: string[] = [];
			return {
				urls,
				fetch: async (url: string) => {
					urls.push(url);
					return new Response(body, { status });
				},
			};
		};

		test('defaults to https://<host>/manifest.webmanifest', async () => {
			const site = answer(200, JSON.stringify(WEB_MANIFEST));
			await run({ fetch: site.fetch });
			expect(site.urls).toEqual([`https://app.example.com${MANIFEST_PATH}`]);
			const written = JSON.parse(
				await readFile(join(root, 'android/twa-manifest.json'), 'utf8'),
			);
			expect(written.iconUrl).toBe('https://app.example.com/pwa-512x512.png');
		});

		test('refuses a non-200 answer, invalid JSON and a network failure', async () => {
			await expect(run({ fetch: answer(404, '').fetch })).rejects.toThrow(
				'answered 404',
			);
			await expect(run({ fetch: answer(200, '<html>').fetch })).rejects.toThrow(
				'is not valid JSON',
			);
			await expect(
				run({
					fetch: async () => {
						throw new Error('offline');
					},
				}),
			).rejects.toThrow('Could not fetch the web manifest');
		});
	});

	describe('config', () => {
		test('passes enableNotifications and themeColorDark to the manifest', async () => {
			await config({ enableNotifications: true, themeColorDark: '#121212' });
			await run();
			const written = JSON.parse(
				await readFile(join(root, 'android/twa-manifest.json'), 'utf8'),
			);
			expect(written.enableNotifications).toBe(true);
			expect(written.themeColorDark).toBe('#121212');
		});

		test('refuses a non-boolean enableNotifications and a non-hex themeColorDark', () => {
			expect(() =>
				parseTwaConfig({ ...CONFIG, enableNotifications: 'yes' }, 'c.json'),
			).toThrow('"enableNotifications" must be true or false');
			expect(() =>
				parseTwaConfig({ ...CONFIG, themeColorDark: 'black' }, 'c.json'),
			).toThrow('"themeColorDark" must be a hex colour');
		});
	});

	describe('keytool', () => {
		test('uses the JDK of ~/.bubblewrap/config.json when it has one', async () => {
			await mkdir(join(root, '.bubblewrap'));
			const layout =
				process.platform === 'darwin' ? 'jdk/Contents/Home/bin' : 'jdk/bin';
			await mkdir(join(root, layout), { recursive: true });
			await writeFile(join(root, layout, 'keytool'), '');
			await writeFile(
				join(root, '.bubblewrap/config.json'),
				JSON.stringify({ jdkPath: join(root, 'jdk') }),
			);
			const expected = join(root, layout, 'keytool');
			expect(await resolveKeytool(undefined, root)).toBe(expected);
			const { runner, argvs } = fake();
			await run({}, runner);
			expect(argvs.at(-1)?.[0]).toBe(expected);
		});

		test('looks in Contents/Home first on darwin, then bin/', async () => {
			await mkdir(join(root, '.bubblewrap'));
			await writeFile(
				join(root, '.bubblewrap/config.json'),
				JSON.stringify({ jdkPath: join(root, 'jdk') }),
			);
			await mkdir(join(root, 'jdk/bin'), { recursive: true });
			await writeFile(join(root, 'jdk/bin/keytool'), '');
			expect(await resolveKeytool(undefined, root, 'darwin')).toBe(
				join(root, 'jdk/bin/keytool'),
			);
			await mkdir(join(root, 'jdk/Contents/Home/bin'), { recursive: true });
			await writeFile(join(root, 'jdk/Contents/Home/bin/keytool'), '');
			expect(await resolveKeytool(undefined, root, 'darwin')).toBe(
				join(root, 'jdk/Contents/Home/bin/keytool'),
			);
			// Linux has no Contents/Home layout.
			expect(await resolveKeytool(undefined, root, 'linux')).toBe(
				join(root, 'jdk/bin/keytool'),
			);
		});

		test('fails early when keytool starts but exits non-zero (a macOS stub)', async () => {
			const seen: string[] = [];
			const runner: Runner = async (argv) => {
				seen.push(argv[0] ?? '');
				return { code: 1, stdout: '' };
			};
			await expect(run({}, runner)).rejects.toThrow('no working JDK');
			expect(seen).toEqual(['keytool']);
		});

		test('falls back to the PATH: no config, empty jdkPath, missing file', async () => {
			expect(await resolveKeytool(undefined, root)).toBe('keytool');
			await mkdir(join(root, '.bubblewrap'));
			const file = join(root, '.bubblewrap/config.json');
			await writeFile(file, JSON.stringify({ jdkPath: '' }));
			expect(await resolveKeytool(undefined, root)).toBe('keytool');
			await writeFile(file, JSON.stringify({ jdkPath: join(root, 'gone') }));
			expect(await resolveKeytool(undefined, root)).toBe('keytool');
			await writeFile(file, '{');
			expect(await resolveKeytool(undefined, root)).toBe('keytool');
		});

		test('expands a leading ~ in the configured path', async () => {
			expect(await resolveKeytool('~/jdk/bin/keytool', '/home/u')).toBe(
				'/home/u/jdk/bin/keytool',
			);
			expect(await resolveKeytool('/opt/keytool', '/home/u')).toBe(
				'/opt/keytool',
			);
		});

		test('fails before Bubblewrap when keytool cannot start', async () => {
			const started: string[] = [];
			const runner: Runner = async (argv) => {
				started.push(argv[0] ?? '');
				if (argv[0] === 'keytool') throw new Error('spawn ENOENT');
				return { code: 0, stdout: '' };
			};
			await expect(run({}, runner)).rejects.toThrow('Could not start keytool');
			expect(started).toEqual(['keytool']);
			expect(
				await Bun.file(join(root, 'android/twa-manifest.json')).exists(),
			).toBe(false);
		});
	});
});
