/** Which `keytool` the command runs, and whether it can start. */

import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { TwaCommandError } from './twa-config';
import { type Runner, start } from './twa-runner';

/**
 * The configured `keytool` (a leading `~` expanded), else the JDK Bubblewrap
 * downloaded (`jdkPath` of `~/.bubblewrap/config.json`), else the PATH's.
 */
export async function resolveKeytool(
	configured: string | undefined,
	home: string,
	platform: string = process.platform,
): Promise<string> {
	if (configured !== undefined) {
		return configured === '~' || configured.startsWith('~/')
			? join(home, configured.slice(1))
			: configured;
	}
	try {
		const parsed: unknown = JSON.parse(
			await readFile(join(home, '.bubblewrap', 'config.json'), 'utf8'),
		);
		const jdk = (parsed as { jdkPath?: unknown } | null)?.jdkPath;
		if (typeof jdk === 'string' && jdk.trim() !== '') {
			// Bubblewrap's JdkHelper joins `Contents/Home` on macOS.
			const layouts =
				platform === 'darwin'
					? [
							join(jdk, 'Contents', 'Home', 'bin', 'keytool'),
							join(jdk, 'bin', 'keytool'),
						]
					: [join(jdk, 'bin', 'keytool')];
			for (const candidate of layouts) {
				if (await isFile(candidate)) return candidate;
			}
		}
	} catch {
		// No Bubblewrap config, or no usable JDK in it: the PATH's keytool.
	}
	return 'keytool';
}

async function isFile(path: string): Promise<boolean> {
	try {
		return (await stat(path)).isFile();
	} catch {
		return false;
	}
}

/** Fails fast, before Bubblewrap runs for minutes: `keytool` must start. */
export async function assertKeytoolStarts(
	runner: Runner,
	keytool: string,
	cwd: string,
): Promise<void> {
	const result = await start(runner, [keytool, '-help'], {
		cwd,
		inherit: false,
	});
	// A macOS /usr/bin/keytool stub without Java starts, then exits non-zero.
	if (result.code !== 0) {
		throw new TwaCommandError(
			`${keytool} -help failed (exit ${result.code}): no working JDK. Install one, or set "keytool" in the config.`,
		);
	}
}
