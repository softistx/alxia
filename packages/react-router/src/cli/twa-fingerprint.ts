/** The signing key's SHA-256 certificate fingerprint, read with `keytool`. */

import { FINGERPRINT_PATTERN } from '../twa/patterns';
import { start } from './twa-bubblewrap';
import { TwaCommandError, type TwaConfig } from './twa-config';
import type { Runner } from './twa-runner';

export async function keyFingerprint(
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
