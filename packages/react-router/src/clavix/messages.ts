import type { ClavixNotice } from './notice';

/** The words of the sign-in page's notices, for one language. */
export interface ClavixMessages {
	readonly 'signed-out': string;
	readonly 'session-expired': string;
	readonly cancelled: string;
	readonly suspended: string;
	readonly expired: string;
	readonly down: string;
	readonly provider: string;
	readonly generic: string;
	/** Before a support reference: `{reference}` is replaced. */
	readonly reference: string;
	/** The accessible name and tooltip of the support reference's copy button. */
	readonly copyReference: string;
	/** The link that also ends the visitor's session at the identity provider. */
	readonly signOutOfProvider: string;
	/** The sign-in button. */
	readonly continue: string;
}

/** English and French. */
export const clavixMessages = {
	en: {
		'signed-out': 'You are signed out.',
		'session-expired': 'Your session ended. Sign in again to continue.',
		cancelled: 'The sign-in was cancelled. You can try again.',
		suspended:
			'This account or organisation is suspended. Contact your administrator or the support.',
		expired: 'The sign-in took too long or was already used. Start again.',
		down: 'The sign-in service did not answer. Try again in a moment.',
		provider: 'The sign-in service refused the request.',
		generic: 'The sign-in could not be completed.',
		reference: 'Reference to quote to the support: {reference}',
		copyReference: 'Copy reference',
		signOutOfProvider: 'Also sign out of Clavix',
		continue: 'Continue with Clavix',
	},
	fr: {
		'signed-out': 'Vous êtes déconnecté.',
		'session-expired':
			'Votre session a pris fin. Reconnectez-vous pour continuer.',
		cancelled: 'La connexion a été annulée. Vous pouvez réessayer.',
		suspended:
			'Ce compte ou cette organisation est suspendu. Contactez votre administrateur ou le support.',
		expired:
			'La connexion a pris trop de temps ou a déjà été utilisée. Recommencez.',
		down: 'Le service de connexion ne répond pas. Réessayez dans un instant.',
		provider: 'Le service de connexion a refusé la demande.',
		generic: 'La connexion n’a pas pu aboutir.',
		reference: 'Référence à communiquer au support : {reference}',
		copyReference: 'Copier la référence',
		signOutOfProvider: 'Me déconnecter aussi de Clavix',
		continue: 'Continuer avec Clavix',
	},
} as const satisfies Record<'en' | 'fr', ClavixMessages>;

/** A message template split around its `{reference}` placeholder. */
export function splitReference(template: string): readonly [string, string] {
	const [before = '', after = ''] = template.split('{reference}');
	return [before, after];
}

/** The sentence of a notice, and the reference line when it has one. */
export function clavixNoticeText(
	notice: ClavixNotice,
	messages: ClavixMessages = clavixMessages.en,
): { readonly text: string; readonly reference: string | null } {
	const reference =
		'reference' in notice && notice.reference
			? splitReference(messages.reference).join(notice.reference)
			: null;
	return { text: messages[notice.kind], reference };
}
