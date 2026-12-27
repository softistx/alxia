import type { Account, AccountKey } from './account';
import { createContext } from './context';
import { accept } from './invitations/accept';
import type { Invitation } from './invitations/invitation';
import { type InviteInput, invite } from './invitations/invite';
import { pendingInvitations } from './invitations/pending';
import { resend } from './invitations/resend';
import { revokeInvitation } from './invitations/revoke-invitation';
import { changeRole } from './operators/change-role';
import { type GrantInput, grantOperator } from './operators/grant';
import { type Operator, requireOperator } from './operators/operator';
import { listOperators, roleOf } from './operators/read';
import { revokeOperator } from './operators/revoke';
import type { OperatorsOptions } from './ports';
import type { Permission, Role } from './roles';

/** The platform's operators: who they are, what they may do and how they join. */
export interface Operators {
	/** Creates the collections, indexes and lock document; every call does it first. */
	prepare(): Promise<void>;
	roleOf(account: AccountKey): Promise<Role | null>;
	list(): Promise<Operator[]>;
	/** The operator, when their role holds `permission`; else `FORBIDDEN`, with its `reason`. */
	require(account: AccountKey, permission: Permission): Promise<Operator>;
	changeRole(actor: AccountKey, id: string, role: Role): Promise<Operator>;
	revoke(actor: AccountKey, id: string): Promise<boolean>;
	invite(actor: AccountKey, input: InviteInput): Promise<Invitation>;
	resend(actor: AccountKey, invitationId: string): Promise<Invitation>;
	revokeInvitation(actor: AccountKey, invitationId: string): Promise<boolean>;
	pending(): Promise<Invitation[]>;
	accept(token: string, account: Account): Promise<Operator>;
	/** For the server command only: it checks no actor. */
	grant(input: GrantInput): Promise<Operator>;
}

export function createOperators(options: OperatorsOptions): Operators {
	const context = createContext(options);
	return {
		prepare: () => context.ready(),
		roleOf: (account) => roleOf(context, account),
		list: () => listOperators(context),
		async require(account, permission) {
			await context.ready();
			return requireOperator(context, account, permission);
		},
		changeRole: async (actor, id, role) => changeRole(context, actor, id, role),
		revoke: (actor, id) => revokeOperator(context, actor, id),
		invite: (actor, input) => invite(context, actor, input),
		resend: (actor, invitationId) => resend(context, actor, invitationId),
		revokeInvitation: (actor, invitationId) =>
			revokeInvitation(context, actor, invitationId),
		pending: () => pendingInvitations(context),
		accept: async (token, account) => accept(context, token, account),
		grant: (input) => grantOperator(context, input),
	};
}
