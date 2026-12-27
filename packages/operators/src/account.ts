/** How an operator is keyed: the identity provider's issuer and subject. */
export interface AccountKey {
	issuer: string;
	subject: string;
}

/** A signed-in account, as the identity provider describes it. */
export interface Account extends AccountKey {
	email: string;
	emailVerified: boolean;
	name?: string | null;
}

/** What the package asks of the application's accounts. */
export interface OperatorAccounts {
	/** Whether the account can still sign in; a disabled or deleted one answers `false`. */
	active(account: AccountKey): Promise<boolean>;
	/** The account holding this address (lower case), for the grant command; `null` when none does. */
	findByEmail(email: string): Promise<Account | null>;
}

/** The actor and target string of an account in the platform log: identifiers only. */
export const actorOf = ({ issuer, subject }: AccountKey): string =>
	`${issuer}#${subject}`;

/** An address as it is compared and stored. */
export const normalizeEmail = (email: string): string =>
	email.trim().toLowerCase();
