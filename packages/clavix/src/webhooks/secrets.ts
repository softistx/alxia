import { readFileSync } from 'node:fs';
import { verifyStandardWebhook } from '@softistx/janus-webhooks';
import { secretFileProblem } from '../env/secret-file';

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
