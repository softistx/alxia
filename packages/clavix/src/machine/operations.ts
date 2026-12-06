import { ClavixMachineError } from './errors';
import type { Call } from './graphql';
import { identityOf, importedOf, invitationOf, listOf, userOf } from './parse';
import type { ClavixMachine } from './types';

const LOCALE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const USER =
	'id email name emailVerified active createdAt picture profile { givenName familyName locale }';

type Operation<Name extends keyof ClavixMachine> = ClavixMachine[Name];

export const machineOf =
	(call: Call): Operation<'machine'> =>
	async () => {
		const data = await call(
			'query { machine { clientId clientName tenantId scopes } }',
		);
		return identityOf(data['machine']);
	};

export const inviteUserOf =
	(call: Call): Operation<'inviteUser'> =>
	async (email) => {
		const data = await call(
			'mutation($email: EmailAddress!) { inviteUser(email: $email) { id email invitedAt expiresAt } }',
			{ email },
		);
		return invitationOf(data['inviteUser']);
	};

export const createUserOf =
	(call: Call): Operation<'createUser'> =>
	async (input) => {
		const data = await call(
			`mutation($input: CreateUserInput!) { createUser(input: $input) { ${USER} } }`,
			{ input },
		);
		return userOf(data['createUser']);
	};

export const importUsersOf =
	(call: Call): Operation<'importUsers'> =>
	async (users) => {
		const data = await call(
			'mutation($users: [ImportUserInput!]!) { importUsers(users: $users) { externalId sub status emailVerified } }',
			{ users },
		);
		return listOf(data['importUsers'], importedOf);
	};

/**
 * `importUsers` with one row: the API has no read by address, and the import
 * is the one call that answers the id whether it created the account or found
 * it. `externalId` is required by the schema and never stored: a constant.
 */
export const ensureUserByEmailOf =
	(importUsers: Operation<'importUsers'>): Operation<'ensureUserByEmail'> =>
	async ({ email, name, locale, emailVerified }) => {
		const trimmed = name?.trim().slice(0, 200);
		const [row] = await importUsers([
			{
				externalId: '1',
				email,
				emailVerified: emailVerified ?? false,
				...(trimmed ? { name: trimmed } : {}),
				...(locale && LOCALE.test(locale) ? { locale } : {}),
			},
		]);
		if (row === undefined) throw new ClavixMachineError('invalid_response');
		return { sub: row.sub, created: row.created };
	};

export const lookupUserOf =
	(call: Call): Operation<'user'> =>
	async (by) => {
		const bad = () =>
			new TypeError('clavixMachine.user: give id or email, one of them');
		let data: Record<string, unknown>;
		if ('id' in by && !('email' in by)) {
			if (typeof by.id !== 'string' || by.id === '') throw bad();
			data = await call(`query($id: ID!) { user(id: $id) { ${USER} } }`, {
				id: by.id,
			});
		} else if ('email' in by && !('id' in by)) {
			if (typeof by.email !== 'string' || by.email === '') throw bad();
			data = await call(
				`query($email: EmailAddress!) { user(email: $email) { ${USER} } }`,
				{ email: by.email },
			);
		} else {
			throw bad();
		}
		const found = data['user'];
		return found === null || found === undefined ? null : userOf(found);
	};

export const disableUserOf =
	(call: Call): Operation<'disableUser'> =>
	async (userId) => {
		const data = await call(
			`mutation($id: ID!) { disableUser(userId: $id) { ${USER} } }`,
			{ id: userId },
		);
		return userOf(data['disableUser']);
	};

export const enableUserOf =
	(call: Call): Operation<'enableUser'> =>
	async (userId) => {
		const data = await call(
			`mutation($id: ID!) { enableUser(userId: $id) { ${USER} } }`,
			{ id: userId },
		);
		return userOf(data['enableUser']);
	};

export const deleteUserOf =
	(call: Call): Operation<'deleteUser'> =>
	async (userId) => {
		const data = await call('mutation($id: ID!) { deleteUser(userId: $id) }', {
			id: userId,
		});
		const done = data['deleteUser'];
		if (typeof done !== 'boolean') {
			throw new ClavixMachineError('invalid_response');
		}
		return done;
	};
