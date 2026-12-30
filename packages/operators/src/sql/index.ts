/** `@softistx/alxia-operators/sql`: the platform operators on PostgreSQL. */
export {
	type Account,
	type AccountKey,
	actorOf,
	type OperatorAccounts,
} from '../account';
export type { Operators } from '../create-operators';
export {
	type ForbiddenReason,
	OPERATOR_ERRORS,
	OperatorError,
	type OperatorErrorCode,
	type OperatorErrorStatus,
} from '../errors';
export {
	GRANT_USAGE,
	type GrantCommandDeps,
	operatorsGrant,
} from '../grant-command';
export type { Invitation } from '../invitations/invitation';
export type { InviteInput } from '../invitations/invite';
export {
	ACTION_PATTERN,
	type LogEntry,
	type LogEvent,
	type LogFilter,
	type LogFilterValue,
	type LogPage,
	type LogQuery,
} from '../log/event';
export { GRANT_ACTOR, type GrantInput } from '../operators/grant';
export type { Operator } from '../operators/operator';
export type { InvitationMessage, OperatorMail } from '../ports';
export { type Permission, ROLES, type Role, roleAllows } from '../roles';
export {
	requireTenantAccess,
	TENANT_STATUSES,
	type TenantStatus,
} from '../tenant-status';
export { createOperators } from './create-operators';
export type { SqlDb, SqlTx } from './db';
export type { OperatorsOptions } from './options';
export {
	type CountingPlatformLog,
	createPlatformLog,
	type PlatformLog,
} from './platform-log';
export {
	platformLog,
	platformOperatorInvitations,
	platformOperatorLock,
	platformOperatorRevocations,
	platformOperators,
} from './tables';
