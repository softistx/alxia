/**
 * The `alxia-react-router twa` command: config, secrets, `twa-manifest.json`,
 * Bubblewrap, the key's fingerprint. Every process goes through the injected
 * `Runner`.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import {
	TWA_MANIFEST_FILE,
	TwaManifestError,
	twaManifest,
} from '../twa/manifest';
import { FINGERPRINT_PATTERN } from '../twa/patterns';
import {
	DEFAULT_CONFIG_FILE,
	parseTwaConfig,
	TwaCommandError,
	type TwaConfig,
} from './twa-config';
import type { Runner } from './twa-runner';
import { assertPrivateFile, readPassword } from './twa-secrets';

/** The Bubblewrap release this command was written against (its `twa-manifest.json` fields). */
export const BUBBLEWRAP = '@bubblewrap/cli@1.28.1';

export interface TwaOptions {
	/** The config file, relative to the root: `twa.config.json` by default. */
	readonly config?: string;
	/** Append the ignore entries to the root's `.gitignore` (`true` by default). */
	readonly gitignore?: boolean;
}

export interface TwaResult {
	readonly bundle: string;
	readonly apk: string;
	/** The signing key's SHA-256 certificate fingerprint, as `assetLinks` expects it. */
	readonly fingerprint: string;
}

/** Where `main` prints, as lines. */
export type Say = (line: string) => void;

/** Runs the whole flow in `root`; throws `TwaCommandError`. */
export async function twaBuild(
	root: string,
	options: TwaOptions,
	runner: Runner,
	say: Say,
): Promise<TwaResult> {
	const configFile = options.config ?? DEFAULT_CONFIG_FILE;
	const config = parseTwaConfig(
		await readJson(resolve(root, configFile), 'config file'),
		configFile,
	);
	const path = (file: string) => resolve(root, file);
	const keystore = path(config.keystore.file);
	await assertPrivateFile(keystore, 'The keystore');
	const storePasswordFile = path(config.keystore.storePasswordFile);
	const storePassword = await readPassword(
		storePasswordFile,
		'The keystore password file',
	);
	const keyPassword = await readPassword(
		path(config.keystore.keyPasswordFile),
		'The key password file',
	);

	const directory = path(config.directory);
	const manifestFile = join(directory, TWA_MANIFEST_FILE);
	const webManifest = await readJson(path(config.manifest), 'web manifest');
	try {
		const manifest = twaManifest({
			manifest: webManifest as Parameters<typeof twaManifest>[0]['manifest'],
			packageId: config.packageId,
			host: config.host,
			appVersionName: config.appVersionName,
			appVersionCode: config.appVersionCode,
			signingKey: { path: keystore, alias: config.keystore.alias },
			shortcuts: config.shortcuts,
		});
		await mkdir(directory, { recursive: true });
		await writeFile(manifestFile, `${JSON.stringify(manifest, null, '\t')}\n`);
	} catch (error) {
		if (error instanceof TwaManifestError) {
			throw new TwaCommandError(error.message);
		}
		throw error;
	}
	say(`alxia-react-router twa: wrote ${relative(root, manifestFile)}.`);

	if (options.gitignore !== false) {
		const added = await updateGitignore(root, config, [
			config.keystore.file,
			config.keystore.storePasswordFile,
			config.keystore.keyPasswordFile,
		]);
		if (added.length > 0) {
			say(
				`alxia-react-router twa: added ${added.length} entries to .gitignore.`,
			);
		}
	}

	// `update` generates the project from twa-manifest.json (it exists or not);
	// `build` then signs the release bundle and the APK. The passwords travel
	// in the environment, never in argv.
	await bubblewrap(
		runner,
		directory,
		['update', `--manifest=${manifestFile}`, '--skipVersionUpgrade'],
		'update',
	);
	await bubblewrap(
		runner,
		directory,
		['build', `--manifest=${manifestFile}`, '--skipPwaValidation'],
		'build',
		{
			BUBBLEWRAP_KEYSTORE_PASSWORD: storePassword,
			BUBBLEWRAP_KEY_PASSWORD: keyPassword,
		},
	);

	const fingerprint = await keyFingerprint(
		runner,
		config,
		keystore,
		storePasswordFile,
		root,
	);
	const result = {
		bundle: join(directory, 'app-release-bundle.aab'),
		apk: join(directory, 'app-release-signed.apk'),
		fingerprint,
	};
	say(
		`alxia-react-router twa: signed bundle (upload to Google Play): ${relative(root, result.bundle)}`,
	);
	say(
		`alxia-react-router twa: signed APK (adb install -r): ${relative(root, result.apk)}`,
	);
	say(
		`alxia-react-router twa: SHA-256 fingerprint of the signing key:\n${fingerprint}`,
	);
	say(
		'alxia-react-router twa: list it in assetLinks({ fingerprints }), with the Play App Signing one once the app is on Google Play.',
	);
	return result;
}

async function bubblewrap(
	runner: Runner,
	cwd: string,
	args: readonly string[],
	step: string,
	env?: Record<string, string>,
): Promise<void> {
	const argv = ['bunx', BUBBLEWRAP, ...args];
	const result = await start(runner, argv, {
		cwd,
		inherit: true,
		...(env && { env }),
	});
	if (result.code !== 0) {
		throw new TwaCommandError(
			`Bubblewrap ${step} failed (exit ${result.code}). Its output is above.`,
		);
	}
}

async function keyFingerprint(
	runner: Runner,
	config: TwaConfig,
	keystore: string,
	storePasswordFile: string,
	cwd: string,
): Promise<string> {
	const result = await start(
		runner,
		[
			config.keytool,
			'-list',
			'-v',
			'-keystore',
			keystore,
			'-alias',
			config.keystore.alias,
			'-storepass:file',
			storePasswordFile,
		],
		{ cwd, inherit: false },
	);
	if (result.code !== 0) {
		throw new TwaCommandError(
			`keytool could not read the key "${config.keystore.alias}" of ${config.keystore.file} (exit ${result.code}): check the alias and the keystore password.`,
		);
	}
	const fingerprint = parseFingerprint(result.stdout);
	if (fingerprint === undefined) {
		throw new TwaCommandError(
			'keytool printed no SHA-256 fingerprint for the key.',
		);
	}
	return fingerprint;
}

async function start(
	runner: Runner,
	argv: readonly string[],
	options: Parameters<Runner>[1],
): ReturnType<Runner> {
	try {
		return await runner(argv, options);
	} catch {
		throw new TwaCommandError(
			`Could not start ${argv[0]}. Is it installed and on the PATH?`,
		);
	}
}

/** The `SHA256:` line of `keytool -list -v`, validated, or `undefined`. */
export function parseFingerprint(output: string): string | undefined {
	const match = /SHA-?256:\s*([0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){31})/.exec(
		output,
	);
	const value = match?.[1]?.toUpperCase();
	return value !== undefined && FINGERPRINT_PATTERN.test(value)
		? value
		: undefined;
}

const GITIGNORE_HEADER = '# Trusted Web Activity (alxia-react-router twa)';

/** The ignore entries for the Android project, its outputs and the secrets. */
export function gitignoreEntries(
	directory: string,
	secretFiles: readonly string[],
): string[] {
	const dir = directory.replace(/^\.\//, '').replace(/\/$/, '');
	const inside = secretFiles
		.map((file) => file.replace(/^\.\//, ''))
		.filter((file) => !isAbsolute(file) && !file.startsWith('..'));
	return [
		...new Set([
			`${dir}/.gradle/`,
			`${dir}/build/`,
			`${dir}/app/build/`,
			`${dir}/local.properties`,
			`${dir}/*.aab`,
			`${dir}/*.apk`,
			'*.keystore',
			'*.jks',
			...inside,
		]),
	];
}

/** `existing` with the missing entries appended under a header, or `existing` itself. */
export function withGitignoreEntries(
	existing: string,
	entries: readonly string[],
): { text: string; added: string[] } {
	const present = new Set(existing.split('\n').map((line) => line.trim()));
	const added = entries.filter((entry) => !present.has(entry));
	if (added.length === 0) return { text: existing, added };
	const head =
		existing === '' || existing.endsWith('\n') ? existing : `${existing}\n`;
	const gap = head === '' ? '' : '\n';
	return {
		text: `${head}${gap}${GITIGNORE_HEADER}\n${added.join('\n')}\n`,
		added,
	};
}

async function updateGitignore(
	root: string,
	config: TwaConfig,
	secretFiles: readonly string[],
): Promise<string[]> {
	const file = join(root, '.gitignore');
	const existing = await readFile(file, 'utf8').catch(() => '');
	const { text, added } = withGitignoreEntries(
		existing,
		gitignoreEntries(config.directory, secretFiles),
	);
	if (added.length > 0) await writeFile(file, text);
	return added;
}

async function readJson(file: string, what: string): Promise<unknown> {
	let text: string;
	try {
		text = await readFile(file, 'utf8');
	} catch {
		throw new TwaCommandError(`The ${what} ${file} does not exist.`);
	}
	try {
		return JSON.parse(text);
	} catch {
		throw new TwaCommandError(`The ${what} ${file} is not valid JSON.`);
	}
}
