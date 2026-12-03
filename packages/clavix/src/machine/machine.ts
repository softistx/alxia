import { readFileSync } from 'node:fs';
import { secretFileProblem } from '../env/secret-file';
import { graphqlCall } from './graphql';
import {
	createUserOf,
	deleteUserOf,
	disableUserOf,
	enableUserOf,
	ensureUserByEmailOf,
	importUsersOf,
	inviteUserOf,
	lookupUserOf,
	machineOf,
} from './operations';
import { proofMaker } from './proof';
import { CLAVIX_USERS_SCOPE, tokenSource } from './token';
import { transportOf } from './transport';
import type {
	ClavixMachine,
	ClavixMachineEnv,
	ClavixMachineOptions,
} from './types';

const fail = (reason: string): never => {
	throw new TypeError(`clavixMachine: ${reason}`);
};

function secretOf(options: ClavixMachineOptions): string {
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

function originOf(issuer: string): string {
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

/**
 * The client of a Clavix tenant's machine users API: a client_credentials
 * token for the `clavix:users` scope (`scope: CLAVIX_MACHINE_SCOPE` adds the read), kept until shortly before it expires
 * (one request for concurrent callers, asked again once if the API refuses
 * it), and typed calls on `POST <issuer>/machine/graphql`. Every failure is a
 * `ClavixMachineError`.
 *
 * ```ts
 * const machine = clavixMachine.fromEnv(clavixEnv({ resource: true }));
 * const { sub, created } = await machine.ensureUserByEmail({ email: 'ada@example.com' });
 * ```
 */
function build(options: ClavixMachineOptions): ClavixMachine {
	const origin = originOf(options.issuer);
	if (options.clientId.trim() === '') fail('clientId is empty');
	const clientSecret = secretOf(options);
	const audience = `${origin}/machine/graphql`;
	const now = options.now ?? Date.now;
	const transport = transportOf({
		fetch: options.fetch ?? fetch,
		proofs: options.dpop === false ? undefined : proofMaker(now),
		timeoutMs: options.timeoutMs ?? 10_000,
	});
	const tokens = tokenSource({
		origin,
		audience,
		clientId: options.clientId,
		clientSecret,
		scope: options.scope ?? CLAVIX_USERS_SCOPE,
		transport,
		now,
	});
	const call = graphqlCall({ url: audience, tokens, transport });

	const importUsers = importUsersOf(call);
	return {
		issuer: options.issuer,
		machine: machineOf(call),
		inviteUser: inviteUserOf(call),
		createUser: createUserOf(call),
		importUsers,
		ensureUserByEmail: ensureUserByEmailOf(importUsers),
		user: lookupUserOf(call),
		disableUser: disableUserOf(call),
		enableUser: enableUserOf(call),
		deleteUser: deleteUserOf(call),
	};
}

/** The variable a missing setting is read from, named in the error. */
const required = (value: string | undefined, variable: string): string =>
	value === undefined || value === '' ? fail(`${variable} is not set`) : value;

/**
 * `clavixMachine` from the `ClavixEnv` that `clavixEnv()` parsed: the issuer,
 * `CLAVIX_MACHINE_CLIENT_ID` and `CLAVIX_MACHINE_SECRET_FILE`. A missing one
 * is a `TypeError` naming its variable.
 */
function fromEnv(
	env: ClavixMachineEnv,
	options: Pick<
		ClavixMachineOptions,
		'fetch' | 'dpop' | 'timeoutMs' | 'now' | 'scope'
	> = {},
): ClavixMachine {
	return build({
		...options,
		issuer: required(env.issuer, 'CLAVIX_ISSUER'),
		clientId: required(env.machineClientId, 'CLAVIX_MACHINE_CLIENT_ID'),
		clientSecretFile: required(
			env.machineSecretFile,
			'CLAVIX_MACHINE_SECRET_FILE',
		),
	});
}

export const clavixMachine = Object.assign(build, { fromEnv });
