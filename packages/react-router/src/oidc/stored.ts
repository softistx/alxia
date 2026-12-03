import type { DpopKey } from './dpop';

/** The sign-in challenge sealed in the short-lived flow cookie. */
export interface Flow {
	readonly state: string;
	readonly nonce: string;
	readonly verifier: string;
	readonly next: string;
	readonly exp: number;
	/** The `acr_values` this sign-in asked for (a step-up): the id token's `acr` must be one of them. */
	/** The `sub` of the session live when a step-up started: the callback refuses another subject. */
	readonly sub?: string | undefined;
	readonly acr?: readonly string[] | undefined;
	readonly dpop?: DpopKey | undefined;
}

/** The tokens sealed in the session cookie. */
export interface Stored {
	readonly idToken: string;
	readonly accessToken: string;
	readonly refreshToken?: string | undefined;
	readonly expiresAt: number;
	readonly dpop?: DpopKey | undefined;
}

const isKey = (value: unknown): value is DpopKey =>
	typeof value === 'object' &&
	value !== null &&
	['ES256', 'EdDSA'].includes(
		(value as Record<string, unknown>)['alg'] as string,
	) &&
	typeof (value as Record<string, unknown>)['jwk'] === 'object';

const acrOf = (value: object): unknown =>
	(value as Record<string, unknown>)['acr'];

export const isFlow = (value: unknown): value is Flow =>
	typeof value === 'object' &&
	value !== null &&
	['state', 'nonce', 'verifier', 'next'].every(
		(key) => typeof (value as Record<string, unknown>)[key] === 'string',
	) &&
	typeof (value as Record<string, unknown>)['exp'] === 'number' &&
	(typeof (value as Record<string, unknown>)['sub'] === 'string' ||
		(value as Record<string, unknown>)['sub'] === undefined) &&
	(acrOf(value) === undefined ||
		(Array.isArray(acrOf(value)) &&
			(acrOf(value) as unknown[]).every((v) => typeof v === 'string'))) &&
	((value as Record<string, unknown>)['dpop'] === undefined ||
		isKey((value as Record<string, unknown>)['dpop']));

export const isStored = (value: unknown): value is Stored =>
	typeof value === 'object' &&
	value !== null &&
	typeof (value as Record<string, unknown>)['idToken'] === 'string' &&
	typeof (value as Record<string, unknown>)['accessToken'] === 'string' &&
	typeof (value as Record<string, unknown>)['expiresAt'] === 'number' &&
	((value as Record<string, unknown>)['dpop'] === undefined ||
		isKey((value as Record<string, unknown>)['dpop']));
