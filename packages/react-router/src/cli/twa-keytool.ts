/** Which `keytool` the command runs, and whether it can start. */

import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Runner } from './twa-runner';
import { start } from './twa-runner';

/**
 * The configured `keytool` (a leading `~` expanded), else the JDK Bubblewrap
 * downloaded (`jdkPath` of `~/.bubblewrap/config.json`), else the PATH's.
 */
export async function resolveKeytool(
	configured: string | undefined,
	home: string,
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
			const candidate = join(jdk, 'bin', 'keytool');
			if ((await stat(candidate)).isFile()) return candidate;
		}
	} catch {
		// No Bubblewrap config, or no usable JDK in it: the PATH's keytool.
	}
	return 'keytool';
}

/** Fails fast, before Bubblewrap runs for minutes: `keytool` must start. */
export async function assertKeytoolStarts(
	runner: Runner,
	keytool: string,
	cwd: string,
): Promise<void> {
	await start(runner, [keytool, '-help'], { cwd, inherit: false });
}
