/** The `.gitignore` entries of the Android project, its outputs and the secrets. */

import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import type { TwaConfig } from './twa-config';

const GITIGNORE_HEADER = '# Trusted Web Activity (alxia-react-router twa)';

/** The ignore entries for the Android project, its outputs and the secrets. */
export function gitignoreEntries(
	directory: string,
	secretFiles: readonly string[],
): string[] {
	const dir = directory.replace(/^\.\//, '').replace(/\/$/, '');
	const inside = secretFiles
		.map((file) => file.replace(/^\.\//, ''))
		.filter((file) => !isAbsolute(file) && !file.startsWith('..'));
	return [
		...new Set([
			`${dir}/.gradle/`,
			`${dir}/build/`,
			`${dir}/app/build/`,
			`${dir}/local.properties`,
			`${dir}/*.aab`,
			`${dir}/*.apk`,
			'*.keystore',
			'*.jks',
			...inside,
		]),
	];
}

/** `existing` with the missing entries appended under a header, or `existing` itself. */
export function withGitignoreEntries(
	existing: string,
	entries: readonly string[],
): { text: string; added: string[] } {
	const present = new Set(existing.split('\n').map((line) => line.trim()));
	const added = entries.filter((entry) => !present.has(entry));
	if (added.length === 0) return { text: existing, added };
	const head =
		existing === '' || existing.endsWith('\n') ? existing : `${existing}\n`;
	const gap = head === '' ? '' : '\n';
	return {
		text: `${head}${gap}${GITIGNORE_HEADER}\n${added.join('\n')}\n`,
		added,
	};
}

export async function updateGitignore(
	root: string,
	config: TwaConfig,
	secretFiles: readonly string[],
): Promise<string[]> {
	const file = join(root, '.gitignore');
	const existing = await readFile(file, 'utf8').catch(() => '');
	const { text, added } = withGitignoreEntries(
		existing,
		gitignoreEntries(config.directory, secretFiles),
	);
	if (added.length > 0) await writeFile(file, text);
	return added;
}
