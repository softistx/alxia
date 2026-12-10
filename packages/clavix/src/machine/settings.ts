import { readFileSync } from 'node:fs';
import { secretFileProblem } from '../env/secret-file';

/** Throws the `TypeError` of `who`, naming what it cannot run on. */
export const failOf =
	(who: string) =>
	(reason: string): never => {
		throw new TypeError(`${who}: ${reason}`);
	};

/** The client's secret: the value, or the file it is read from (once, trimmed). */
export function secretOf(
	options: {
		readonly clientSecret?: string | undefined;
		readonly clientSecretFile?: string | undefined;
	},
	fail: (reason: string) => never,
): string {
	const { clientSecret, clientSecretFile } = options;
	if ((clientSecret === undefined) === (clientSecretFile === undefined)) {
		return fail('give clientSecret or clientSecretFile, one of them');
	}
	if (clientSecret !== undefined) {
		return clientSecret.trim() === ''
			? fail('clientSecret is empty')
			: clientSecret;
	}
	const path = clientSecretFile ?? '';
	const problem = secretFileProblem('clientSecretFile', path);
	return problem === undefined
		? readFileSync(path, 'utf8').trim()
		: fail(problem);
}

/** The origin of an issuer URL: https, or http on localhost. */
export function originOf(
	issuer: string,
	fail: (reason: string) => never,
): string {
	let url: URL;
	try {
		url = new URL(issuer);
	} catch {
		return fail(`issuer is not a URL: ${issuer}`);
	}
	const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
	if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
		return fail(`issuer must be an https URL: ${issuer}`);
	}
	return url.origin;
}
