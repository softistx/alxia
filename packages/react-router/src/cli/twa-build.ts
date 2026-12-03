/**
 * The `alxia-react-router twa` command: config, secrets, `twa-manifest.json`,
 * Bubblewrap, the key's fingerprint. Every process goes through the injected
 * `Runner`.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import {
	TWA_MANIFEST_FILE,
	TwaManifestError,
	twaManifest,
} from '../twa/manifest';
import { BUBBLEWRAP, bubblewrap } from './twa-bubblewrap';
import {
	DEFAULT_CONFIG_FILE,
	parseTwaConfig,
	TwaCommandError,
	type TwaConfig,
} from './twa-config';
import { keyFingerprint, parseFingerprint } from './twa-fingerprint';
import {
	gitignoreEntries,
	updateGitignore,
	withGitignoreEntries,
} from './twa-gitignore';
import type { Runner } from './twa-runner';
import { assertPrivateFile, readPassword } from './twa-secrets';

export { BUBBLEWRAP, gitignoreEntries, parseFingerprint, withGitignoreEntries };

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
	const secrets = await readSecrets(root, config);
	const directory = resolve(root, config.directory);
	const manifestFile = await writeManifest(root, directory, config, secrets);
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

	const fingerprint = await keyFingerprint(
		runner,
		config,
		secrets.keystore,
		secrets.storePasswordFile,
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
	root: string,
	directory: string,
	config: TwaConfig,
	secrets: Secrets,
): Promise<string> {
	const manifestFile = join(directory, TWA_MANIFEST_FILE);
	const webManifest = await readJson(
		resolve(root, config.manifest),
		'web manifest',
	);
	try {
		const manifest = twaManifest({
			manifest: webManifest as Parameters<typeof twaManifest>[0]['manifest'],
			packageId: config.packageId,
			host: config.host,
			appVersionName: config.appVersionName,
			appVersionCode: config.appVersionCode,
			signingKey: {
				path: relative(directory, secrets.keystore),
				alias: config.keystore.alias,
			},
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
