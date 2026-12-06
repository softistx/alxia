export interface ClavixMachineOptions {
	/** The tenant's issuer: its host serves `/token` and `/machine/graphql`. */
	readonly issuer: string;
	/** The id of the tenant's confidential client holding the `clavix:users` scope (and `clavix:users.read` to read, with the `scope` option). */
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
	/**
	 * The scopes to ask for, space separated (default `clavix:users`).
	 * `user` needs `clavix:users.read` too: pass `CLAVIX_MACHINE_SCOPE` once the
	 * client has been provisioned with it. Clavix answers `invalid_scope` to a
	 * token request for a scope the client was not granted.
	 */
	readonly scope?: string | undefined;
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
	/** The profile's given name, `null` when unset. */
	readonly givenName: string | null;
	/** The profile's family name, `null` when unset. */
	readonly familyName: string | null;
	/** The profile's locale (a BCP 47 tag such as `fr-CA`), `null` when unset. */
	readonly locale: string | null;
	/**
	 * The absolute URL of the user's picture, `null` when there is none. Serve
	 * it through the app's own `/media` route; never hotlink it from the browser.
	 */
	readonly picture: string | null;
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
	/** The app's id for the user, 1 to 200 characters, unique in the call; never stored, it only comes back in the answer. */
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
	/** True when this call created the account, false when the tenant already had it (its fields are left as they were). */
	readonly created: boolean;
	readonly emailVerified: boolean;
}

export interface ClavixEnsureUserInput {
	readonly email: string;
	readonly name?: string | null | undefined;
	readonly locale?: string | null | undefined;
	/** Whether the app has proved the address (default `false`). `true` also verifies an existing unverified account. */
	readonly emailVerified?: boolean | undefined;
}

export interface ClavixEnsuredUser {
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
	/**
	 * Imports up to 500 users, all or nothing. A row whose address already has
	 * an account is not created again and its fields are not rewritten, but an
	 * unverified account is marked verified when the row says
	 * `emailVerified: true`. It spends the tenant's import budget and takes its
	 * import lock: a call made while another import runs fails with
	 * `SERVICE_UNAVAILABLE`, which is retryable.
	 */
	importUsers(
		users: readonly ClavixImportUser[],
	): Promise<readonly ClavixImportedUser[]>;
	/**
	 * The `sub` of an address, creating the account when the tenant has none.
	 * `user({ email })` reads an account without creating it (scope
	 * `clavix:users.read`); `importUsers` is the one call that answers the id whether it created the
	 * account or found it: this is an import of one row, with its cost (the
	 * tenant's import budget, its import lock, retryable `SERVICE_UNAVAILABLE`)
	 * and its effect: `emailVerified: true` verifies an existing unverified
	 * account. `emailVerified` defaults to `false`; pass `true` only for an
	 * address the app has proved.
	 */
	ensureUserByEmail(input: ClavixEnsureUserInput): Promise<ClavixEnsuredUser>;
	/**
	 * One user of the tenant by id or by address (exactly one of the two), or
	 * `null` when the tenant has none. Needs the `clavix:users.read` scope and
	 * has its own rate-limit budget, apart from the writes. By address it finds
	 * only the account whose login is that address.
	 */
	user(
		by: { readonly id: string } | { readonly email: string },
	): Promise<ClavixTenantUser | null>;
	/** Disables a user: sessions end, no sign-in. Idempotent. */
	disableUser(userId: string): Promise<ClavixTenantUser>;
	/** Enables a disabled user again: sign-in works, ended sessions stay ended. Idempotent. */
	enableUser(userId: string): Promise<ClavixTenantUser>;
	/** Deletes a user for good; `true` also when already gone. */
	deleteUser(userId: string): Promise<boolean>;
}

/** The part of `clavixEnv()`'s result `clavixMachine.fromEnv` reads. */
export interface ClavixMachineEnv {
	readonly issuer: string | undefined;
	readonly machineClientId: string | undefined;
	readonly machineSecretFile: string | undefined;
}
