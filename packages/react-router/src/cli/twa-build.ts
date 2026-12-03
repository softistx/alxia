/**
 * The `alxia-react-router twa` command: config, secrets, `twa-manifest.json`,
 * Bubblewrap, the key's fingerprint. Every process goes through the injected
 * `Runner`.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import {
	TWA_MANIFEST_FILE,
	TwaManifestError,
	type TwaWebManifest,
	twaManifest,
} from '../twa/manifest';
import { BUBBLEWRAP, bubblewrap } from './twa-bubblewrap';
import {
	DEFAULT_CONFIG_FILE,
	parseTwaConfig,
	TwaCommandError,
	type TwaConfig,
} from './twa-config';
import { assertSafeDirectory } from './twa-directory';
import { keyFingerprint, parseFingerprint } from './twa-fingerprint';
import {
	gitignoreEntries,
	updateGitignore,
	withGitignoreEntries,
} from './twa-gitignore';
import { assertKeytoolStarts, resolveKeytool } from './twa-keytool';
import type { Runner } from './twa-runner';
import { assertPrivateFile, readPassword } from './twa-secrets';
import { type Fetch, loadWebManifest } from './twa-web-manifest';

export { BUBBLEWRAP, gitignoreEntries, parseFingerprint, withGitignoreEntries };

export interface TwaOptions {
	/** The config file, relative to the root: `twa.config.json` by default. */
	readonly config?: string;
	/** Append the ignore entries to the root's `.gitignore` (`true` by default). */
	readonly gitignore?: boolean;
	/** Fetches the site's web manifest when the config names no file: the global `fetch` by default. */
	readonly fetch?: Fetch;
	/** The home directory `~/.bubblewrap/config.json` and a `~` path are read from: the user's by default. */
	readonly home?: string;
}

export interface TwaResult {
	readonly bundle: string;
	readonly apk: string;
	/** The signing key's SHA-256 certificate fingerprint, as `assetLinks` expects it. */
	readonly fingerprint: string;
}

/** Where `main` prints, as lines. */
export type Say = (line: string) => void;

interface Secrets {
	readonly keystore: string;
	readonly storePasswordFile: string;
	readonly storePassword: string;
	readonly keyPassword: string;
}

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
	const directory = await assertSafeDirectory(root, config.directory);
	const secrets = await readSecrets(root, config);
	const keytool = await resolveKeytool(
		config.keytool,
		options.home ?? homedir(),
	);
	// Fail fast: Bubblewrap takes minutes, and the fingerprint needs keytool last.
	await assertKeytoolStarts(runner, keytool, root);
	const webManifest = await loadWebManifest(
		root,
		config,
		options.fetch ?? ((url) => fetch(url)),
	);
	const manifestFile = await writeManifest(
		directory,
		webManifest,
		config,
		secrets,
	);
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

	await runBubblewrap(runner, directory, manifestFile, secrets);

	const fingerprint = await keyFingerprint(
		runner,
		config,
		keytool,
		secrets.keystore,
		secrets.storePasswordFile,
		root,
	);
	const result = {
		bundle: join(directory, 'app-release-bundle.aab'),
		apk: join(directory, 'app-release-signed.apk'),
		fingerprint,
	};
	report(say, root, result);
	return result;
}

/** `update` generates the project; `build` signs the bundle and the APK. */
async function runBubblewrap(
	runner: Runner,
	directory: string,
	manifestFile: string,
	secrets: Secrets,
): Promise<void> {
	// `update` generates the project from twa-manifest.json (it exists or not);
	// `build` then signs the release bundle and the APK. The passwords travel
	// in Bubblewrap's environment, not in our own argv.
	await bubblewrap(
		runner,
		directory,
		['update', `--manifest=${manifestFile}`, '--skipVersionUpgrade'],
		'update',
	);
	await bubblewrap(
		runner,
		directory,
		['build', `--manifest=${manifestFile}`],
		'build',
		{
			BUBBLEWRAP_KEYSTORE_PASSWORD: secrets.storePassword,
			BUBBLEWRAP_KEY_PASSWORD: secrets.keyPassword,
		},
	);
}

function report(say: Say, root: string, result: TwaResult): void {
	say(
		`alxia-react-router twa: signed bundle (upload to Google Play): ${relative(root, result.bundle)}`,
	);
	say(
		`alxia-react-router twa: signed APK (adb install -r): ${relative(root, result.apk)}`,
	);
	say(
		`alxia-react-router twa: SHA-256 fingerprint of the signing key:\n${result.fingerprint}`,
	);
	say(
		'alxia-react-router twa: list it in assetLinks({ fingerprints }), with the Play App Signing one once the app is on Google Play.',
	);
}

/** Checks the three secret files and reads the passwords. */
async function readSecrets(root: string, config: TwaConfig): Promise<Secrets> {
	const keystore = resolve(root, config.keystore.file);
	await assertPrivateFile(keystore, 'The keystore');
	const storePasswordFile = resolve(root, config.keystore.storePasswordFile);
	const storePassword = await readPassword(
		storePasswordFile,
		'The keystore password file',
	);
	const keyPassword = await readPassword(
		resolve(root, config.keystore.keyPasswordFile),
		'The key password file',
	);
	return { keystore, storePasswordFile, storePassword, keyPassword };
}

/**
 * Writes `twa-manifest.json`; its signing key path is relative to the
 * directory (Bubblewrap runs there), so the file can be committed.
 */
async function writeManifest(
	directory: string,
	webManifest: TwaWebManifest,
	config: TwaConfig,
	secrets: Secrets,
): Promise<string> {
	const manifestFile = join(directory, TWA_MANIFEST_FILE);
	try {
		const manifest = twaManifest({
			manifest: webManifest,
			packageId: config.packageId,
			host: config.host,
			appVersionName: config.appVersionName,
			appVersionCode: config.appVersionCode,
			signingKey: {
				path: relative(directory, secrets.keystore),
				alias: config.keystore.alias,
			},
			shortcuts: config.shortcuts,
			...(config.enableNotifications !== undefined && {
				enableNotifications: config.enableNotifications,
			}),
			...(config.themeColorDark !== undefined && {
				themeColorDark: config.themeColorDark,
			}),
		});
		await mkdir(directory, { recursive: true });
		await writeFile(manifestFile, `${JSON.stringify(manifest, null, '\t')}\n`);
	} catch (error) {
		if (error instanceof TwaManifestError) {
			throw new TwaCommandError(error.message);
		}
		throw error;
	}
	return manifestFile;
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
