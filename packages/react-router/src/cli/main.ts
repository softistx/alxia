/**
 * The `alxia-react-router` command: its arguments, what it prints, and its
 * exit code. `index.ts` runs it on the process's own.
 */

import { checkHelp } from '../help/check';
import { NAME } from '../vite/entry';
import { reveal } from './reveal';
import { twaBuild } from './twa-build';
import { TwaCommandError } from './twa-config';
import { type Runner, spawnRunner } from './twa-runner';

export const USAGE = `Usage: ${NAME} <command> [options]

Commands:
  reveal [--force]  Write the server alxia() runs by default to app/server.ts,
                    or to alxia({ entry })'s file, to customise it. --force
                    overwrites a file already there.
  help check [--routes <file>] [--flows <dir>] [--ignore <id,id,…>]
                    Fail when a screen route is covered by no flow in
                    docs/flows, a flow cites an unknown route, or a flow
                    cites a missing capture. --routes defaults to
                    app/routes.ts, --flows to docs/flows; --ignore takes
                    route ids (* matches any run) that need no flow.

  twa [--config <file>] [--no-gitignore]
                    Build the Android app of a Trusted Web Activity: read
                    twa.config.json (or --config), write twa-manifest.json,
                    run Bubblewrap (bunx @bubblewrap/cli) to generate the
                    project and build the signed .aab and APK, then print the
                    signing key's SHA-256 fingerprint for assetLinks. The
                    keystore and both passwords are read from files that are
                    owner only (e.g. 0600 or 0400). Run it on a machine you
                    trust: Bubblewrap passes the passwords to its signing
                    tools on their command line, so avoid quotes and spaces
                    in them. --no-gitignore leaves .gitignore alone.

Options:
  --help            Show this help.`;

/** Where the command prints: the process's streams, or a spec's. */
export interface Output {
	readonly out: (line: string) => void;
	readonly err: (line: string) => void;
}

/** Runs the command in `root`; resolves to the process's exit code. */
export async function main(
	args: readonly string[],
	root: string,
	output: Output,
	runner: Runner = spawnRunner,
): Promise<number> {
	const [command, ...options] = args;
	if (command === undefined) {
		output.err(USAGE);
		return 1;
	}
	if (command === '--help' || command === '-h') {
		output.out(USAGE);
		return 0;
	}
	if (command === 'help') return helpCommand(options, root, output);
	if (command === 'twa') return twaCommand(options, root, output, runner);
	if (command !== 'reveal') {
		output.err(`${NAME}: unknown command ${command}.\n\n${USAGE}`);
		return 1;
	}
	if (options.includes('--help') || options.includes('-h')) {
		output.out(USAGE);
		return 0;
	}
	const unknown = options.find((option) => option !== '--force');
	if (unknown !== undefined) {
		output.err(`${NAME}: unknown option ${unknown} for reveal.\n\n${USAGE}`);
		return 1;
	}
	try {
		const result = await reveal(root, options.includes('--force'));
		if ('exists' in result) {
			output.err(
				`${NAME}: ${result.exists} already exists, and reveal leaves it as it is. Run ${NAME} reveal --force to overwrite it.`,
			);
			return 1;
		}
		output.out(
			`${NAME}: wrote ${result.written}, the server alxia() runs by default.\nNext: uncomment configure in ${result.written} to add the app's middlewares and /api; bun run dev picks it up.`,
		);
		return 0;
	} catch (error) {
		output.err(error instanceof Error ? error.message : String(error));
		return 1;
	}
}

async function helpCommand(
	args: readonly string[],
	root: string,
	output: Output,
): Promise<number> {
	const [sub, ...rest] = args;
	if (sub !== 'check') {
		output.err(`${NAME}: expected "help check".\n\n${USAGE}`);
		return 1;
	}
	const values = new Map<string, string>();
	for (let i = 0; i < rest.length; i++) {
		const flag = rest[i] as string;
		const value = rest[i + 1];
		if (
			!['--routes', '--flows', '--ignore'].includes(flag) ||
			value === undefined
		) {
			output.err(
				`${NAME}: unknown or incomplete option ${flag} for help check.\n\n${USAGE}`,
			);
			return 1;
		}
		values.set(flag.slice(2), value);
		i++;
	}
	const routes = values.get('routes');
	const flows = values.get('flows');
	const ignore = values
		.get('ignore')
		?.split(',')
		.map((id) => id.trim())
		.filter(Boolean);
	try {
		const result = await checkHelp({
			root,
			...(routes === undefined ? {} : { routes }),
			...(flows === undefined ? {} : { flows }),
			...(ignore === undefined ? {} : { ignore }),
		});
		for (const problem of result.problems)
			output.err(`${NAME}: ${problem.message}`);
		if (!result.ok) {
			output.err(
				`${NAME}: ${result.problems.length} problem(s) in the flow docs.`,
			);
			return 1;
		}
		output.out(
			`${NAME}: ${result.flows} flow(s) cover ${result.screens} screen route(s).`,
		);
		return 0;
	} catch (error) {
		output.err(error instanceof Error ? error.message : String(error));
		return 1;
	}
}

async function twaCommand(
	args: readonly string[],
	root: string,
	output: Output,
	runner: Runner,
): Promise<number> {
	let config: string | undefined;
	let gitignore = true;
	for (let i = 0; i < args.length; i++) {
		const flag = args[i] as string;
		if (flag === '--help' || flag === '-h') {
			output.out(USAGE);
			return 0;
		}
		if (flag === '--no-gitignore') {
			gitignore = false;
		} else if (flag.startsWith('--config=') && flag.length > 9) {
			config = flag.slice(9);
		} else if (flag === '--config' && args[i + 1] !== undefined) {
			config = args[++i];
		} else {
			output.err(
				`${NAME}: unknown or incomplete option ${flag} for twa.\n\n${USAGE}`,
			);
			return 1;
		}
	}
	try {
		await twaBuild(
			root,
			{ gitignore, ...(config !== undefined && { config }) },
			runner,
			output.out,
		);
		return 0;
	} catch (error) {
		// A refusal says what to change; anything else is a bug worth its stack.
		output.err(
			error instanceof TwaCommandError
				? `${NAME} twa: ${error.message}`
				: error instanceof Error
					? (error.stack ?? error.message)
					: String(error),
		);
		return 1;
	}
}
