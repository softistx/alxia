export interface ClavixMachineOptions {
	/** The tenant's issuer: its host serves `/token` and `/machine/graphql`. */
	readonly issuer: string;
	/** The id of the tenant's confidential client holding the `clavix:users` scope. */
	readonly clientId: string;
	/** The client's secret. Give this or `clientSecretFile`. */
	readonly clientSecret?: string | undefined;
	/**
	 * A file holding the client's secret, read once at construction and
	 * refused when it is missing, empty or readable by group or others, as
	 * `@softistx/alxia-clavix/env` refuses a `*_FILE`.
	 */
	readonly clientSecretFile?: string | undefined;
	/** `fetch`, for a spec or a proxy (default the global one). */
	readonly fetch?: typeof fetch;
	/**
	 * Bind the token to a key pair of the process with DPoP proofs (RFC 9449,
	 * default `true`). Clavix accepts both; a client it is configured to hold
	 * to DPoP needs it.
	 */
	readonly dpop?: boolean;
	/** How long one request may take, in milliseconds (default 10000). */
	readonly timeoutMs?: number;
	/** The clock, in milliseconds (default `Date.now`). */
	readonly now?: () => number;
}

/** Who the token is, as `machine` answers it. */
export interface ClavixMachineIdentity {
	readonly clientId: string;
	readonly clientName: string;
	readonly tenantId: string;
	readonly scopes: readonly string[];
}

export interface ClavixInvitation {
	readonly id: string;
	readonly email: string;
	readonly invitedAt: Date;
	readonly expiresAt: Date;
}

export interface ClavixTenantUser {
	/** The Clavix user id: the `sub` of the user's tokens. */
	readonly id: string;
	readonly email: string;
	readonly name: string | null;
	readonly emailVerified: boolean;
	/** False once disabled: no sign-in. */
	readonly active: boolean;
	readonly createdAt: Date;
}

export interface ClavixCreateUserInput {
	readonly email: string;
	readonly name?: string | undefined;
	readonly givenName?: string | undefined;
	readonly familyName?: string | undefined;
	/** A BCP 47 language tag. */
	readonly locale?: string | undefined;
	/** Mail the user a link that proves the address (default `true`, Clavix's). */
	readonly sendVerificationLink?: boolean | undefined;
}

export interface ClavixImportUser {
	/** The app's id for the user, unique in the call; it only comes back in the answer. */
	readonly externalId: string;
	/** The id to keep as the Clavix user id (a lowercase UUIDv7, 36 characters); Clavix mints one without it. */
	readonly id?: string | undefined;
	readonly email: string;
	/** Whether the app has proved the address. */
	readonly emailVerified: boolean;
	readonly name?: string | undefined;
	readonly locale?: string | undefined;
}

export interface ClavixImportedUser {
	readonly externalId: string;
	/** The Clavix user id: the `sub` of the user's tokens. */
	readonly sub: string;
	/** True when this call created the account, false when the tenant already had it (left as it was). */
	readonly created: boolean;
	readonly emailVerified: boolean;
}

export interface ClavixResolveInput {
	readonly email: string;
	readonly name?: string | null | undefined;
	readonly locale?: string | null | undefined;
	/** Whether the app has proved the address (default `false`). */
	readonly emailVerified?: boolean | undefined;
}

export interface ClavixResolvedUser {
	/** The Clavix user id: the `sub` of the user's tokens. */
	readonly sub: string;
	/** True when this call created the account, false when it already existed. */
	readonly created: boolean;
}

/** Every call throws a `ClavixMachineError`. */
export interface ClavixMachine {
	/** The issuer of the tenant whose users this client manages. */
	readonly issuer: string;
	/** Who the token is: the client and the one tenant it acts on. */
	machine(): Promise<ClavixMachineIdentity>;
	/** Mails an invitation into the tenant's user pool. `USER_EXISTS` when the address has an account. */
	inviteUser(email: string): Promise<ClavixInvitation>;
	/** Creates an active, passwordless user. `USER_EXISTS` when the address has an account. */
	createUser(input: ClavixCreateUserInput): Promise<ClavixTenantUser>;
	/** Imports up to 500 users, all or nothing; an existing address is left as it is. */
	importUsers(
		users: readonly ClavixImportUser[],
	): Promise<readonly ClavixImportedUser[]>;
	/**
	 * The `sub` of an address, creating the account when the tenant has none:
	 * Clavix has no read by e-mail, and `importUsers` is the one call that
	 * answers the id whether it created the account or found it.
	 */
	resolveByEmail(input: ClavixResolveInput): Promise<ClavixResolvedUser>;
	/** Disables a user: sessions end, no sign-in. Idempotent. There is no enable here. */
	disableUser(userId: string): Promise<ClavixTenantUser>;
	/** Deletes a user for good; `true` also when already gone. */
	deleteUser(userId: string): Promise<boolean>;
}
