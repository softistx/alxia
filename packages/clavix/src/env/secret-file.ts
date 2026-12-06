import { readFileSync, statSync } from 'node:fs';

/** What a secret file is: its text, not there (yet), or unusable. */
export type SecretFileState =
	| { readonly kind: 'ok'; readonly text: string }
	| { readonly kind: 'absent' }
	| { readonly kind: 'bad'; readonly problem: string };

const bad = (problem: string): SecretFileState => ({ kind: 'bad', problem });

/**
 * Classifies the file at `path`, wording problems with the variable's name.
 * `absent` is a missing path (ENOENT, ENOTDIR), a directory or an empty file:
 * something that can appear later. Any other failure (a permission on a
 * parent, a loose mode, a special file) is `bad`. Neither the path nor the
 * content is ever put in a message.
 */
export function secretFileState(name: string, path: string): SecretFileState {
	let stat: ReturnType<typeof statSync>;
	try {
		stat = statSync(path);
	} catch (error) {
		const code =
			error instanceof Error && 'code' in error ? error.code : undefined;
		if (code === 'ENOENT' || code === 'ENOTDIR') return { kind: 'absent' };
		return bad(
			`${name} points at a file that does not exist or cannot be reached`,
		);
	}
	if (stat.isDirectory()) return { kind: 'absent' };
	if (!stat.isFile()) return bad(`${name} does not point at a regular file`);
	if ((stat.mode & 0o077) !== 0) {
		return bad(
			`${name} is readable by group or others (mode ${(stat.mode & 0o777).toString(8)}); restrict it to its owner, such as chmod 600`,
		);
	}
	let text: string;
	try {
		text = readFileSync(path, 'utf8');
	} catch {
		return bad(
			`${name} points at a file that cannot be read: check its permissions`,
		);
	}
	return text.trim() === '' ? { kind: 'absent' } : { kind: 'ok', text };
}

/**
 * Why the file at `path` cannot be a secret, worded with the variable's
 * name; `undefined` when it can. A directory and an empty file are refused
 * here (a variable is read once, at start-up).
 */
export function secretFileProblem(
	name: string,
	path: string,
): string | undefined {
	const state = secretFileState(name, path);
	if (state.kind === 'ok') return undefined;
	if (state.kind === 'bad') return state.problem;
	try {
		if (statSync(path).isDirectory()) {
			return `${name} points at a directory, not a file`;
		}
	} catch {
		return `${name} points at a file that does not exist or cannot be reached`;
	}
	return `${name} points at an empty file`;
}

/**
 * Whether `path` is an existing regular file, owner-only, that holds nothing
 * but whitespace: the placeholder an API mounts before the secret exists.
 */
export function isEmptySecretFile(path: string): boolean {
	if (secretFileState('', path).kind !== 'absent') return false;
	try {
		return statSync(path).isFile();
	} catch {
		return false;
	}
}
