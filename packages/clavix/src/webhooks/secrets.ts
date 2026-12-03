import { readFileSync, statSync } from 'node:fs';
import { verifyStandardWebhook } from '@softistx/janus-webhooks';

const fail = (reason: string): never => {
	throw new TypeError(`clavixWebhooks: ${reason}`);
};

export type Secrets = readonly [string, ...string[]];

/**
 * The verifier itself decides what a secret is: it parses the key before it
 * reads a header, so a call on an empty request throws for a bad secret and
 * answers `null` for a good one. Its message never holds the value.
 */
function checked(secrets: readonly string[]): Secrets {
	const [first, ...rest] = secrets;
	if (first === undefined || rest.length > 1) {
		return fail('give one whsec_ secret, or two while Clavix rolls it');
	}
	secrets.forEach((secret, index) => {
		try {
			verifyStandardWebhook({
				secrets: [secret],
				headers: new Headers(),
				body: '',
			});
		} catch (error) {
			fail(
				`secret ${index + 1} is not a valid whsec_ secret (${error instanceof Error ? error.message : 'refused'})`,
			);
		}
	});
	return [first, ...rest];
}

type Source = {
	readonly secret?: string | readonly string[] | undefined;
	readonly secretFile?: string | undefined;
};

/** What the file is: its secrets, `absent` (retry later), or a throw (a bad file). */
function fromFile(path: string): Secrets | 'absent' {
	let stat: ReturnType<typeof statSync>;
	try {
		stat = statSync(path);
	} catch {
		return 'absent';
	}
	if (stat.isDirectory()) return 'absent';
	if (!stat.isFile())
		return fail('secretFile does not point at a regular file');
	if ((stat.mode & 0o077) !== 0) {
		return fail(
			`secretFile is readable by group or others (mode ${(stat.mode & 0o777).toString(8)}); restrict it to its owner, such as chmod 600`,
		);
	}
	let text: string;
	try {
		text = readFileSync(path, 'utf8');
	} catch {
		return fail(
			'secretFile points at a file that cannot be read: check its permissions',
		);
	}
	const parts = text.split(/\s+/).filter((part) => part !== '');
	return parts.length === 0 ? 'absent' : checked(parts);
}

/**
 * The signing secrets of the options, as a reader. An inline `secret` is
 * checked now and a bad one throws, naming its position, never its value.
 * A `secretFile` is read on the first call and kept: `'absent'` while the
 * file is missing, empty or a directory (the next call reads it again); a
 * throw for a file that is there but unsafe or holding a malformed secret.
 */
export function secretsReader(options: Source): () => Secrets | 'absent' {
	const { secret, secretFile } = options;
	if ((secret === undefined) === (secretFile === undefined)) {
		return fail('give secret or secretFile, one of them');
	}
	if (secret !== undefined) {
		const secrets = checked(typeof secret === 'string' ? [secret] : secret);
		return () => secrets;
	}
	let kept: Secrets | undefined;
	return () => {
		if (kept !== undefined) return kept;
		const read = fromFile(secretFile ?? '');
		if (read === 'absent') return read;
		kept = read;
		return read;
	};
}
