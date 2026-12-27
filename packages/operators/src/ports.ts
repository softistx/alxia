import type { Db, MongoClient } from 'mongodb';
import type { AccountKey, OperatorAccounts } from './account';
import type { PlatformLog } from './platform-log';
import type { Role } from './roles';

/** What the invitation e-mail is made of. `token` goes in the link, and nowhere else. */
export interface InvitationMessage {
	invitationId: string;
	email: string;
	role: Role;
	token: string;
	expiresAt: Date;
	inviter: AccountKey & { email: string; name: string | null };
}

export interface OperatorMail {
	/** Sends one invitation e-mail. */
	invitation(message: InvitationMessage): Promise<void>;
	/** Told of a send that threw, by the error's name only. */
	failed(failure: {
		invitationId: string;
		error: string;
	}): void | Promise<void>;
}

/** What `createOperators` is built on. No port has a default. */
export interface OperatorsOptions {
	/** The client of `db`, on a replica set: role writes run in a transaction. */
	client: MongoClient;
	/** The application's global database, never a tenant's. */
	db: Db;
	audit: Pick<PlatformLog, 'prepare' | 'record'>;
	mail: OperatorMail;
	accounts: OperatorAccounts;
	/** Runs the task after the request answered. The task never rejects. */
	background: (task: () => Promise<void>) => void | Promise<void>;
	clock: () => Date;
	/** How long an invitation can be accepted: 7 days. */
	invitationTtlMs?: number;
	/** The least time between two e-mails to one address: 60 s. */
	cooldownMs?: number;
	/** The most pending, unexpired invitations: 500. */
	maxPending?: number;
	/** How long one `accounts` call may take: 5000 ms. */
	accountsTimeoutMs?: number;
}
