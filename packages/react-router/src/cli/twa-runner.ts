/**
 * The one place the `twa` command starts a process. `twa-build.ts` takes a
 * `Runner`, so its specs inject a fake and never start Bubblewrap, a JDK
 * or the Android SDK.
 */

export interface RunOptions {
	readonly cwd: string;
	/** Added to the parent's environment: where the passwords travel, never argv. */
	readonly env?: Readonly<Record<string, string>>;
	/** Share the terminal (Bubblewrap prompts and prints its progress) instead of capturing stdout. */
	readonly inherit: boolean;
}

export interface RunResult {
	readonly code: number;
	/** The captured stdout; empty when `inherit` is set. */
	readonly stdout: string;
}

export type Runner = (
	argv: readonly string[],
	options: RunOptions,
) => Promise<RunResult>;

/** The real runner. It throws when the program cannot be started. */
export const spawnRunner: Runner = async (argv, options) => {
	const proc = Bun.spawn([...argv], {
		cwd: options.cwd,
		env: { ...process.env, ...options.env },
		stdin: options.inherit ? 'inherit' : 'ignore',
		stdout: options.inherit ? 'inherit' : 'pipe',
		stderr: options.inherit ? 'inherit' : 'pipe',
	});
	const stdout = options.inherit ? '' : await new Response(proc.stdout).text();
	return { code: await proc.exited, stdout };
};
