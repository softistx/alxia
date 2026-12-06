import { ClavixMachineError } from './errors';
import { isRecord } from './graphql';
import type {
	ClavixImportedUser,
	ClavixInvitation,
	ClavixMachineIdentity,
	ClavixTenantUser,
} from './types';

const bad = (): never => {
	throw new ClavixMachineError('invalid_response');
};

const text = (row: Record<string, unknown>, key: string): string => {
	const value = row[key];
	return typeof value === 'string' ? value : bad();
};

const flag = (row: Record<string, unknown>, key: string): boolean => {
	const value = row[key];
	return typeof value === 'boolean' ? value : bad();
};

const date = (row: Record<string, unknown>, key: string): Date => {
	const at = new Date(text(row, key));
	return Number.isNaN(at.getTime()) ? bad() : at;
};

const row = (value: unknown): Record<string, unknown> =>
	isRecord(value) ? value : bad();

export const identityOf = (value: unknown): ClavixMachineIdentity => {
	const r = row(value);
	const scopes = r['scopes'];
	if (!Array.isArray(scopes) || !scopes.every((s) => typeof s === 'string')) {
		return bad();
	}
	return {
		clientId: text(r, 'clientId'),
		clientName: text(r, 'clientName'),
		tenantId: text(r, 'tenantId'),
		scopes,
	};
};

export const invitationOf = (value: unknown): ClavixInvitation => {
	const r = row(value);
	return {
		id: text(r, 'id'),
		email: text(r, 'email'),
		invitedAt: date(r, 'invitedAt'),
		expiresAt: date(r, 'expiresAt'),
	};
};

/** A nullable string: `null` when the API has none, anything else than a string is invalid. */
const nullableText = (row: Record<string, unknown>, key: string) => {
	const value = row[key];
	if (value === null) return null;
	return typeof value === 'string' ? value : bad();
};

export const userOf = (value: unknown): ClavixTenantUser => {
	const r = row(value);
	const name = r['name'];
	const profile = row(r['profile']);
	return {
		id: text(r, 'id'),
		email: text(r, 'email'),
		name: typeof name === 'string' ? name : null,
		emailVerified: flag(r, 'emailVerified'),
		active: flag(r, 'active'),
		createdAt: date(r, 'createdAt'),
		givenName: nullableText(profile, 'givenName'),
		familyName: nullableText(profile, 'familyName'),
		locale: nullableText(profile, 'locale'),
		picture: nullableText(r, 'picture'),
	};
};

export const importedOf = (value: unknown): ClavixImportedUser => {
	const r = row(value);
	const status = r['status'];
	if (status !== 'CREATED' && status !== 'EXISTING') return bad();
	return {
		externalId: text(r, 'externalId'),
		sub: text(r, 'sub'),
		created: status === 'CREATED',
		emailVerified: flag(r, 'emailVerified'),
	};
};

export const listOf = <T>(value: unknown, read: (v: unknown) => T): T[] =>
	Array.isArray(value) ? value.map(read) : bad();
