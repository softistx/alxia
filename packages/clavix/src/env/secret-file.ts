import { readFileSync, statSync } from 'node:fs';

/**
 * Why the file at `path` cannot be a secret, worded with the variable's
 * name; `undefined` when it can. Neither the path nor the content is ever
 * put in the message, and the content is read only to see that it is not
 * blank.
 */
export function secretFileProblem(
	name: string,
	path: string,
): string | undefined {
	let stat: ReturnType<typeof statSync>;
	try {
		stat = statSync(path);
	} catch {
		return `${name} points at a file that does not exist or cannot be reached`;
	}
	if (stat.isDirectory()) {
		return `${name} points at a directory, not a file`;
	}
	if (!stat.isFile()) return `${name} does not point at a regular file`;
	if ((stat.mode & 0o077) !== 0) {
		return `${name} is readable by group or others (mode ${(stat.mode & 0o777).toString(8)}); restrict it to its owner, such as chmod 600`;
	}
	let text: string;
	try {
		text = readFileSync(path, 'utf8');
	} catch {
		return `${name} points at a file that cannot be read: check its permissions`;
	}
	if (text.trim() === '') return `${name} points at an empty file`;
	return undefined;
}
