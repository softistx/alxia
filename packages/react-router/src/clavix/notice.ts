import {
	CLAVIX_REFUSALS,
	type ClavixRefusal,
	isSupportReference,
} from './refusal';

/** The query parameters the routes put on the sign-in page. */
export const CLAVIX_PARAMS = {
	/** A refused sign-in: a {@link ClavixRefusal}. */
	error: 'clavix-error',
	/** The support reference of a refusal. */
	reference: 'ref',
	/** The visitor just signed out. */
	signedOut: 'signed-out',
	/** The session ended and could not be refreshed. */
	expired: 'expired',
} as const;

/** What the sign-in page has to say. */
export type ClavixNotice =
	| { readonly kind: 'signed-out' }
	| { readonly kind: 'session-expired' }
	| {
			readonly kind: ClavixRefusal;
			/** The code to quote to the support; `null` for a refusal the visitor can retry. */
			readonly reference: string | null;
	  };

/** How loud a notice is: the tone of its alert. */
export type ClavixTone = 'error' | 'warning' | 'info';

/** The tone of a notice. A refusal the visitor caused or can retry is not an error. */
export function clavixToneOf(notice: ClavixNotice): ClavixTone {
	switch (notice.kind) {
		case 'signed-out':
		case 'cancelled':
		case 'expired':
			return 'info';
		case 'session-expired':
		case 'down':
			return 'warning';
		default:
			return 'error';
	}
}

/**
 * The notice a sign-in URL asks for, or `null`. Only the bounded set is read: a
 * refusal outside it, or a reference of another shape, is dropped.
 */
export function clavixNoticeOf(params: URLSearchParams): ClavixNotice | null {
	const error = params.get(CLAVIX_PARAMS.error);
	const refusal = CLAVIX_REFUSALS.find((kind) => kind === error);
	if (refusal) {
		const reference = params.get(CLAVIX_PARAMS.reference);
		return {
			kind: refusal,
			reference: isSupportReference(reference) ? reference : null,
		};
	}
	if (params.has(CLAVIX_PARAMS.signedOut)) return { kind: 'signed-out' };
	if (params.has(CLAVIX_PARAMS.expired)) return { kind: 'session-expired' };
	return null;
}
