import { readFileSync } from 'node:fs';
import { secretFileProblem } from '../env/secret-file';
import { ClavixMachineError } from './errors';
import { graphqlCall } from './graphql';
import { identityOf, importedOf, invitationOf, listOf, userOf } from './parse';
import { proofMaker } from './proof';
import { CLAVIX_USERS_SCOPE, tokenSource } from './token';
import { transportOf } from './transport';
import type { ClavixMachine, ClavixMachineOptions } from './types';

const LOCALE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const USER = 'id email name emailVerified active createdAt';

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
 * token for the `clavix:users` scope, kept until shortly before it expires
 * (one request for concurrent callers, asked again once if the API refuses
 * it), and typed calls on `POST <issuer>/machine/graphql`. Every failure is a
 * `ClavixMachineError`.
 *
 * ```ts
 * const machine = clavixMachine({
 *   issuer: env.issuer,
 *   clientId: env.machineClientId,
 *   clientSecretFile: env.machineSecretFile,
 * });
 * const { sub, created } = await machine.resolveByEmail({ email: 'ada@example.com' });
 * ```
 */
export function clavixMachine(options: ClavixMachineOptions): ClavixMachine {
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
		scope: CLAVIX_USERS_SCOPE,
		transport,
		now,
	});
	const call = graphqlCall({ url: audience, tokens, transport });

	async function importUsers(
		users: Parameters<ClavixMachine['importUsers']>[0],
	) {
		const data = await call(
			'mutation($users: [ImportUserInput!]!) { importUsers(users: $users) { externalId sub status emailVerified } }',
			{ users },
		);
		return listOf(data['importUsers'], importedOf);
	}

	return {
		issuer: options.issuer,
		async machine() {
			const data = await call(
				'query { machine { clientId clientName tenantId scopes } }',
			);
			return identityOf(data['machine']);
		},
		async inviteUser(email) {
			const data = await call(
				'mutation($email: EmailAddress!) { inviteUser(email: $email) { id email invitedAt expiresAt } }',
				{ email },
			);
			return invitationOf(data['inviteUser']);
		},
		async createUser(input) {
			const data = await call(
				`mutation($input: CreateUserInput!) { createUser(input: $input) { ${USER} } }`,
				{ input },
			);
			return userOf(data['createUser']);
		},
		importUsers,
		async resolveByEmail({ email, name, locale, emailVerified }) {
			const trimmed = name?.trim().slice(0, 200);
			const [row] = await importUsers([
				{
					externalId: email,
					email,
					emailVerified: emailVerified ?? false,
					...(trimmed ? { name: trimmed } : {}),
					...(locale && LOCALE.test(locale) ? { locale } : {}),
				},
			]);
			if (row === undefined) throw new ClavixMachineError('invalid_response');
			return { sub: row.sub, created: row.created };
		},
		async disableUser(userId) {
			const data = await call(
				`mutation($id: ID!) { disableUser(userId: $id) { ${USER} } }`,
				{ id: userId },
			);
			return userOf(data['disableUser']);
		},
		async deleteUser(userId) {
			const data = await call(
				'mutation($id: ID!) { deleteUser(userId: $id) }',
				{ id: userId },
			);
			const done = data['deleteUser'];
			if (typeof done !== 'boolean') {
				throw new ClavixMachineError('invalid_response');
			}
			return done;
		},
	};
}
