/** Running Bubblewrap and the other tools through the injected `Runner`. */

import { TwaCommandError } from './twa-config';
import type { Runner } from './twa-runner';

/** The Bubblewrap release this command was written against (its `twa-manifest.json` fields). */
export const BUBBLEWRAP = '@bubblewrap/cli@1.28.1';

export async function bubblewrap(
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

export async function start(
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
