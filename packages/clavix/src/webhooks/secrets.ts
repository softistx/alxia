import { readFileSync } from 'node:fs';
import { secretFileProblem } from '../env/secret-file';

// `whsec_` and the base64 of 24 to 64 bytes: what verifyStandardWebhook accepts
// (anything else it throws on, at the first request).
const SHAPE = /^whsec_[A-Za-z0-9+/]+={0,2}$/;

const fail = (reason: string): never => {
	throw new TypeError(`clavixWebhooks: ${reason}`);
};

export type Secrets = readonly [string, ...string[]];

function checked(secrets: readonly string[]): Secrets {
	const [first, ...rest] = secrets;
	if (first === undefined || rest.length > 1) {
		return fail('give one whsec_ secret, or two while Clavix rolls it');
	}
	secrets.forEach((secret, index) => {
		const bytes = Buffer.from(secret.slice('whsec_'.length), 'base64').length;
		if (!SHAPE.test(secret) || bytes < 24 || bytes > 64) {
			fail(
				`secret ${index + 1} is not a whsec_ secret (base64 of 24 to 64 bytes)`,
			);
		}
	});
	return [first, ...rest];
}

/**
 * The signing secrets of the options: `secret` (one or two) or the content of
 * `secretFile`, the file checked as `@softistx/alxia-clavix/env` checks a
 * `*_FILE`. A bad one throws an error that names its position, never its
 * value.
 */
export function secretsOf(options: {
	readonly secret?: string | readonly string[] | undefined;
	readonly secretFile?: string | undefined;
}): Secrets {
	const { secret, secretFile } = options;
	if ((secret === undefined) === (secretFile === undefined)) {
		return fail('give secret or secretFile, one of them');
	}
	if (secret !== undefined) {
		return checked(typeof secret === 'string' ? [secret] : secret);
	}
	const path = secretFile ?? '';
	const problem = secretFileProblem('secretFile', path);
	if (problem !== undefined) return fail(problem);
	return checked(
		readFileSync(path, 'utf8')
			.split(/\s+/)
			.filter((part) => part !== ''),
	);
}
