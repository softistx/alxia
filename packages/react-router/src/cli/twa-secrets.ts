import { stat } from 'node:fs/promises';
import { TwaCommandError } from './twa-config';

/**
 * Throws unless `file` is a regular file readable by its owner alone
 * (mode 0600 or 0400: no access for group or others). A secret file others can read is refused, not fixed.
 */
export async function assertPrivateFile(
	file: string,
	label: string,
): Promise<void> {
	let info: Awaited<ReturnType<typeof stat>>;
	try {
		info = await stat(file);
	} catch {
		throw new TwaCommandError(`${label} ${file} does not exist.`);
	}
	if (!info.isFile()) {
		throw new TwaCommandError(`${label} ${file} is not a regular file.`);
	}
	const mode = info.mode & 0o777;
	if ((mode & 0o077) !== 0) {
		throw new TwaCommandError(
			`${label} ${file} has mode ${mode.toString(8).padStart(4, '0')}: it must be owner only (e.g. 0600 or 0400). Run chmod 600 ${file}.`,
		);
	}
}

/** A password file's content with its final newline removed; never echoed. */
export async function readPassword(
	file: string,
	label: string,
): Promise<string> {
	await assertPrivateFile(file, label);
	const password = (await Bun.file(file).text()).replace(/\r?\n$/, '');
	if (password === '') {
		throw new TwaCommandError(`${label} ${file} is empty.`);
	}
	return password;
}
