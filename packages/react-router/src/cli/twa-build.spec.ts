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
import { main, USAGE } from './main';
import {
	BUBBLEWRAP,
	gitignoreEntries,
	parseFingerprint,
	twaBuild,
	withGitignoreEntries,
} from './twa-build';
import { TwaCommandError } from './twa-config';
import type { Runner, RunOptions } from './twa-runner';

const FINGERPRINT = Array.from({ length: 32 }, (_, i) =>
	i.toString(16).padStart(2, '0').toUpperCase(),
).join(':');
const KEYTOOL_OUTPUT = `Alias name: upload\nCertificate fingerprints:\n\t SHA1: 00:11\n\t SHA256: ${FINGERPRINT}\n`;
const STORE_PASSWORD = 'store-secret-123';
const KEY_PASSWORD = 'key-secret-456';

const WEB_MANIFEST = {
	name: 'Example App',
	short_name: 'Example',
	start_url: '/',
	theme_color: '#6750a4',
	background_color: '#fffbfe',
	icons: [{ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' }],
};

const CONFIG = {
	packageId: 'com.example.app',
	host: 'app.example.com',
	manifest: 'manifest.json',
	appVersionName: '1.0.0',
	appVersionCode: 3,
	keystore: {
		file: '.secrets/upload.keystore',
		alias: 'upload',
		storePasswordFile: '.secrets/store.pass',
		keyPasswordFile: '.secrets/key.pass',
	},
};

interface Call {
	argv: readonly string[];
	options: RunOptions;
}

/** A runner that records its calls and answers like Bubblewrap and keytool. */
function fakeRunner(
	answer: (argv: readonly string[]) => { code: number; stdout?: string } = (
		argv,
	) => ({ code: 0, stdout: argv[0] === 'keytool' ? KEYTOOL_OUTPUT : '' }),
) {
	const calls: Call[] = [];
	const runner: Runner = async (argv, options) => {
		// The `keytool -help` start check is not one of the steps under test.
		if (argv[1] !== '-help') calls.push({ argv, options });
		const result = answer(argv);
		return { code: result.code, stdout: result.stdout ?? '' };
	};
	return { runner, calls };
}

describe('twaBuild', () => {
	let root: string;
	const lines: string[] = [];
	const say = (line: string) => lines.push(line);

	async function secret(file: string, content: string, mode = 0o600) {
		await Bun.write(join(root, file), content);
		await chmod(join(root, file), mode);
	}

	beforeEach(async () => {
		lines.length = 0;
		root = await mkdtemp(join(tmpdir(), 'alxia-twa-'));
		await mkdir(join(root, '.secrets'));
		await writeFile(join(root, 'twa.config.json'), JSON.stringify(CONFIG));
		await writeFile(join(root, 'manifest.json'), JSON.stringify(WEB_MANIFEST));
		await secret('.secrets/upload.keystore', 'not-a-real-keystore');
		await secret('.secrets/store.pass', `${STORE_PASSWORD}\n`);
		await secret('.secrets/key.pass', KEY_PASSWORD);
	});
	afterEach(async () => {
		await rm(root, { recursive: true, force: true });
	});

	test('writes the manifest, runs update then build then keytool, and returns the fingerprint', async () => {
		const { runner, calls } = fakeRunner();
		const result = await twaBuild(root, { home: root }, runner, say);

		const written = JSON.parse(
			await readFile(join(root, 'android/twa-manifest.json'), 'utf8'),
		);
		expect(written).toMatchObject({
			packageId: 'com.example.app',
			host: 'app.example.com',
			appVersion: '1.0.0',
			appVersionCode: 3,
			iconUrl: 'https://app.example.com/pwa-512x512.png',
			signingKey: {
				path: '../.secrets/upload.keystore',
				alias: 'upload',
			},
		});
		const manifest = join(root, 'android/twa-manifest.json');
		expect(calls.map((call) => call.argv)).toEqual([
			[
				'bunx',
				BUBBLEWRAP,
				'update',
				`--manifest=${manifest}`,
				'--skipVersionUpgrade',
			],
			['bunx', BUBBLEWRAP, 'build', `--manifest=${manifest}`],
			[
				'keytool',
				'-list',
				'-v',
				'-keystore',
				join(root, '.secrets/upload.keystore'),
				'-alias',
				'upload',
				'-storepass:file',
				join(root, '.secrets/store.pass'),
			],
		]);
		expect(calls.every((call) => call.options.cwd !== undefined)).toBe(true);
		expect(calls[0]?.options.cwd).toBe(join(root, 'android'));
		expect(result.fingerprint).toBe(FINGERPRINT);
		expect(result.bundle).toBe(join(root, 'android/app-release-bundle.aab'));
		expect(lines.join('\n')).toContain(FINGERPRINT);
	});

	test('hands the passwords over in the environment of build only, never in argv or output', async () => {
		const { runner, calls } = fakeRunner();
		await twaBuild(root, { home: root }, runner, say);

		expect(calls[1]?.options.env).toEqual({
			BUBBLEWRAP_KEYSTORE_PASSWORD: STORE_PASSWORD,
			BUBBLEWRAP_KEY_PASSWORD: KEY_PASSWORD,
		});
		expect(calls[0]?.options.env).toBeUndefined();
		expect(calls[2]?.options.env).toBeUndefined();
		for (const call of calls) {
			const argv = call.argv.join(' ');
			expect(argv).not.toContain(STORE_PASSWORD);
			expect(argv).not.toContain(KEY_PASSWORD);
		}
		const printed = lines.join('\n');
		expect(printed).not.toContain(STORE_PASSWORD);
		expect(printed).not.toContain(KEY_PASSWORD);
	});

	test('appends the ignore entries once, the secret files included', async () => {
		await twaBuild(root, { home: root }, fakeRunner().runner, say);
		const first = await readFile(join(root, '.gitignore'), 'utf8');
		expect(first).toContain('android/build/');
		expect(first).toContain('android/*.aab');
		expect(first).toContain('.secrets/upload.keystore');
		expect(first).toContain('.secrets/store.pass');
		await twaBuild(root, { home: root }, fakeRunner().runner, say);
		expect(await readFile(join(root, '.gitignore'), 'utf8')).toBe(first);
	});

	test('leaves .gitignore alone with gitignore: false', async () => {
		await twaBuild(
			root,
			{ gitignore: false, home: root },
			fakeRunner().runner,
			say,
		);
		expect(await Bun.file(join(root, '.gitignore')).exists()).toBe(false);
	});

	test.each([
		['the keystore', '.secrets/upload.keystore'],
		['the keystore password file', '.secrets/store.pass'],
		['the key password file', '.secrets/key.pass'],
	])(
		'refuses %s when it is readable by others, and runs nothing',
		async (label, file) => {
			await chmod(join(root, file), 0o644);
			const { runner, calls } = fakeRunner();
			const failure = twaBuild(root, { home: root }, runner, say);
			await expect(failure).rejects.toThrow(TwaCommandError);
			await expect(failure).rejects.toThrow(
				`${label[0]?.toUpperCase()}${label.slice(1)} ${join(root, file)} has mode 0644: it must be owner only (e.g. 0600 or 0400)`,
			);
			expect(calls).toEqual([]);
			expect(
				await Bun.file(join(root, 'android/twa-manifest.json')).exists(),
			).toBe(false);
		},
	);

	test('accepts a read-only owner file (0400)', async () => {
		await chmod(join(root, '.secrets/key.pass'), 0o400);
		const { runner, calls } = fakeRunner();
		await twaBuild(root, { home: root }, runner, say);
		expect(calls.length).toBe(3);
	});

	test('refuses a file open to the group, even when the owner can read it', async () => {
		await chmod(join(root, '.secrets/store.pass'), 0o640);
		await expect(
			twaBuild(root, { home: root }, fakeRunner().runner, say),
		).rejects.toThrow('has mode 0640');
	});

	test('refuses a missing or empty secret file', async () => {
		await rm(join(root, '.secrets/key.pass'));
		await expect(
			twaBuild(root, { home: root }, fakeRunner().runner, say),
		).rejects.toThrow('does not exist');
		await secret('.secrets/key.pass', '\n');
		await expect(
			twaBuild(root, { home: root }, fakeRunner().runner, say),
		).rejects.toThrow('key.pass is empty');
	});

	test('reports a failed Bubblewrap step with its exit code', async () => {
		const { runner, calls } = fakeRunner((argv) =>
			argv[2] === 'build' ? { code: 2 } : { code: 0 },
		);
		await expect(twaBuild(root, { home: root }, runner, say)).rejects.toThrow(
			'Bubblewrap build failed (exit 2)',
		);
		expect(calls).toHaveLength(2);
	});

	test('reports a program that cannot start', async () => {
		const runner: Runner = async (argv) => {
			if (argv[0] === 'bunx') throw new Error('spawn ENOENT');
			return { code: 0, stdout: KEYTOOL_OUTPUT };
		};
		await expect(twaBuild(root, { home: root }, runner, say)).rejects.toThrow(
			'Could not start bunx',
		);
	});

	test('reports keytool failing and printing no fingerprint', async () => {
		await expect(
			twaBuild(
				root,
				{ home: root },
				fakeRunner((argv) =>
					argv[0] === 'keytool' && argv[1] !== '-help'
						? { code: 1 }
						: { code: 0 },
				).runner,
				say,
			),
		).rejects.toThrow('keytool could not read the key "upload"');
		await expect(
			twaBuild(
				root,
				{ home: root },
				fakeRunner((argv) =>
					argv[0] === 'keytool' ? { code: 0, stdout: 'nothing' } : { code: 0 },
				).runner,
				say,
			),
		).rejects.toThrow('keytool printed no SHA-256 fingerprint');
	});

	test('refuses a bad config, a missing manifest and a manifest the generator refuses', async () => {
		const run = () => twaBuild(root, { home: root }, fakeRunner().runner, say);
		await rm(join(root, 'twa.config.json'));
		await expect(run()).rejects.toThrow('The config file');
		await writeFile(join(root, 'twa.config.json'), '{');
		await expect(run()).rejects.toThrow('is not valid JSON');
		await writeFile(
			join(root, 'twa.config.json'),
			JSON.stringify({ ...CONFIG, host: '' }),
		);
		await expect(run()).rejects.toThrow(
			'twa.config.json: "host" must be a non-empty string.',
		);
		await writeFile(
			join(root, 'twa.config.json'),
			JSON.stringify({ ...CONFIG, appVersionCode: 0 }),
		);
		await expect(run()).rejects.toThrow('"appVersionCode" must be an integer');
		await writeFile(
			join(root, 'twa.config.json'),
			JSON.stringify({ ...CONFIG, keystore: undefined }),
		);
		await expect(run()).rejects.toThrow('"keystore" must be an object');
		await writeFile(join(root, 'twa.config.json'), JSON.stringify(CONFIG));
		await rm(join(root, 'manifest.json'));
		await expect(run()).rejects.toThrow('The web manifest');
		await writeFile(
			join(root, 'manifest.json'),
			JSON.stringify({ ...WEB_MANIFEST, icons: [] }),
		);
		await expect(run()).rejects.toThrow('no 512x512 icon');
	});

	test('reads another config file and its directory and shortcuts', async () => {
		await writeFile(
			join(root, 'other.json'),
			JSON.stringify({
				...CONFIG,
				directory: 'mobile/android',
				shortcuts: [
					{ name: 'New', shortName: 'New', url: '/new', icon: '/s.png' },
				],
			}),
		);
		await twaBuild(
			root,
			{ config: 'other.json', home: root },
			fakeRunner().runner,
			say,
		);
		const written = JSON.parse(
			await readFile(join(root, 'mobile/android/twa-manifest.json'), 'utf8'),
		);
		expect(written.shortcuts[0].url).toBe('https://app.example.com/new');
	});
});

describe('parseFingerprint', () => {
	test('reads the SHA256 line, uppercased, and ignores SHA1', () => {
		expect(parseFingerprint(`SHA256: ${FINGERPRINT.toLowerCase()}`)).toBe(
			FINGERPRINT,
		);
		expect(parseFingerprint('SHA1: 00:11:22')).toBeUndefined();
	});
});

describe('gitignore', () => {
	test('entries keep secrets outside the root out of the list', () => {
		const entries = gitignoreEntries('./android/', [
			'../outside.pass',
			'/abs.pass',
			'k.pass',
		]);
		expect(entries).toContain('android/build/');
		expect(entries).toContain('k.pass');
		expect(entries).not.toContain('../outside.pass');
		expect(entries).not.toContain('/abs.pass');
	});

	test('adds only the missing entries under one header', () => {
		const result = withGitignoreEntries('node_modules\n*.jks', [
			'*.jks',
			'a',
			'b',
		]);
		expect(result.added).toEqual(['a', 'b']);
		expect(result.text).toBe(
			'node_modules\n*.jks\n\n# Trusted Web Activity (alxia-react-router twa)\na\nb\n',
		);
		expect(withGitignoreEntries(result.text, ['a', 'b']).added).toEqual([]);
	});
});

describe('alxia-react-router twa', () => {
	async function run(args: string[], runner: Runner) {
		const out: string[] = [];
		const err: string[] = [];
		const dir = await mkdtemp(join(tmpdir(), 'alxia-twa-main-'));
		const code = await main(
			args,
			dir,
			{ out: (line) => out.push(line), err: (line) => err.push(line) },
			runner,
		);
		await rm(dir, { recursive: true, force: true });
		return { code, out: out.join('\n'), err: err.join('\n') };
	}

	test('prefixes a refusal with the command name and exits 1', async () => {
		const { code, err } = await run(['twa'], fakeRunner().runner);
		expect(code).toBe(1);
		expect(err).toContain('alxia-react-router twa: The config file');
	});

	test('accepts --config=<file> as well as --config <file>', async () => {
		for (const args of [
			['twa', '--config=nope.json'],
			['twa', '--config', 'nope.json'],
		]) {
			const { code, err } = await run(args, fakeRunner().runner);
			expect(code).toBe(1);
			expect(err).toContain('The config file');
			expect(err).toContain('nope.json');
		}
	});

	test('rejects unknown and incomplete options, and shows the usage for --help', async () => {
		expect((await run(['twa', '--nope'], fakeRunner().runner)).err).toContain(
			'unknown or incomplete option --nope for twa',
		);
		expect((await run(['twa', '--config'], fakeRunner().runner)).code).toBe(1);
		expect((await run(['twa', '--config='], fakeRunner().runner)).code).toBe(1);
		expect(await run(['twa', '--help'], fakeRunner().runner)).toEqual({
			code: 0,
			out: USAGE,
			err: '',
		});
	});
});
