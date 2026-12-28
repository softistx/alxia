import type { AccountKey } from '../account';
import type { Invitation } from '../invitations/invitation';
import type { Operator } from '../operators/operator';

/** A stored invitation. Times and turns are the callers'; the id is the store's. */
export interface InvitationRecord extends Invitation {
	tokenHash: string;
	/** The lock turn of the last send. */
	sentTurn: number;
	createdAt: Date;
	endedAt: Date | null;
}

export type NewOperator = Omit<Operator, 'id'>;
export type NewInvitation = Pick<
	InvitationRecord,
	'email' | 'role' | 'invitedBy' | 'sentAt' | 'expiresAt' | 'sentTurn'
>;
export type Sending = Pick<
	InvitationRecord,
	'tokenHash' | 'invitedBy' | 'sentAt' | 'sentTurn' | 'expiresAt'
>;

/** What the rules ask of a database; `Tx` is its transaction handle. */
export interface Store<Tx> {
	/** Makes the storage ready to use. */
	prepare(): Promise<void>;
	/**
	 * Runs `work` alone among every operator write of every server. It may run
	 * `work` again, so `work` writes through `tx` only.
	 */
	locked<T>(work: (tx: Tx, turn: number) => Promise<T>): Promise<T>;

	operatorOf(account: AccountKey, tx?: Tx): Promise<Operator | null>;
	/** Oldest first. */
	operators(): Promise<Operator[]>;
	operatorById(id: string, tx: Tx): Promise<Operator | null>;
	operatorByEmail(email: string, tx: Tx): Promise<Operator | null>;
	owners(tx: Tx): Promise<Operator[]>;
	addOperator(row: NewOperator, tx: Tx): Promise<Operator>;
	changeOperator(
		id: string,
		set: Partial<Pick<Operator, 'email' | 'name' | 'role'>> & {
			updatedAt: Date;
		},
		tx: Tx,
	): Promise<Operator>;
	removeOperator(id: string, tx: Tx): Promise<void>;

	/** Oldest first, expired ones included. */
	pendingInvitations(): Promise<InvitationRecord[]>;
	invitationById(id: string, tx?: Tx): Promise<InvitationRecord | null>;
	invitationTo(email: string, tx: Tx): Promise<InvitationRecord | null>;
	pendingSentBy(inviter: AccountKey, tx: Tx): Promise<InvitationRecord[]>;
	/** Pending, sent to `email` or by `inviter`. */
	pendingAbout(
		email: string,
		inviter: AccountKey,
		tx: Tx,
	): Promise<InvitationRecord[]>;
	/** How many are pending and unexpired at `now`. */
	countOpen(now: Date, tx: Tx): Promise<number>;
	/** Replaces whatever the address had; `hashFor` is given the new id. */
	replaceInvitation(
		row: NewInvitation,
		hashFor: (id: string) => string,
		tx: Tx,
	): Promise<InvitationRecord>;
	resendInvitation(
		id: string,
		sending: Sending,
		tx: Tx,
	): Promise<InvitationRecord>;
	endInvitation(
		id: string,
		status: 'accepted' | 'revoked',
		at: Date,
		tx: Tx,
	): Promise<void>;

	rememberRevocation(
		account: AccountKey,
		at: Date,
		turn: number,
		tx: Tx,
	): Promise<void>;
	revokedTurn(account: AccountKey, tx: Tx): Promise<number | null>;
}
