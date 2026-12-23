/** The words of the account page's managed-identity card, for one language. */
export interface ClavixAccountMessages {
	/** The card's title. */
	readonly title: string;
	readonly name: string;
	readonly email: string;
	/** Shown for a missing name or e-mail. */
	readonly empty: string;
	/** The muted line: the identity and the picture are changed in Clavix. */
	readonly managed: string;
	/** The tonal action opening the hosted account page. */
	readonly manage: string;
	/** Said after `manage` to a screen reader: the link opens a new tab. */
	readonly opensInNewTab: string;
	/**
	 * The badge beside an e-mail that is not confirmed. This word and the three
	 * below are optional: the English ones show when a language leaves them out.
	 */
	readonly emailUnverified?: string;
	/** The label of the password row. */
	readonly password?: string;
	/** The label of the account-deletion row. */
	readonly deletion?: string;
	/** The value of the password and account-deletion rows. */
	readonly managedInClavix?: string;
}

/** English and French. */
export const clavixAccountMessages = {
	en: {
		title: 'Identity',
		name: 'Name',
		email: 'Email',
		empty: 'Not set',
		managed:
			'Your name, email and picture are managed in Clavix. Change them there.',
		manage: 'Manage in Clavix',
		opensInNewTab: 'opens in a new tab',
		emailUnverified: 'Not confirmed',
		password: 'Password',
		deletion: 'Account deletion',
		managedInClavix: 'Managed in Clavix',
	},
	fr: {
		title: 'Identité',
		name: 'Nom',
		email: 'E-mail',
		empty: 'Non renseigné',
		managed:
			'Votre nom, votre e-mail et votre photo sont gérés dans Clavix. Modifiez-les là-bas.',
		manage: 'Gérer dans Clavix',
		opensInNewTab: 's’ouvre dans un nouvel onglet',
		emailUnverified: 'Non confirmé',
		password: 'Mot de passe',
		deletion: 'Suppression du compte',
		managedInClavix: 'Géré dans Clavix',
	},
} as const satisfies Record<'en' | 'fr', ClavixAccountMessages>;

/** `value` parsed as an absolute `http:` or `https:` URL with a host, else `null`. */
function parseHttpUrl(value: string): URL | null {
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
	if (!url.host) return null;
	return url;
}

/**
 * The hosted account page of an issuer: `<issuer>/account`, or `null` for a
 * missing or invalid issuer and for anything but `http:` and `https:` (no
 * `javascript:`). The issuer's path is kept, its trailing slash, query and
 * fragment are not.
 */
export function clavixAccountUrl(
	issuer: string | null | undefined,
): string | null {
	if (!issuer) return null;
	const url = parseHttpUrl(issuer);
	if (!url) return null;
	return `${url.origin}${url.pathname.replace(/\/+$/, '')}/account`;
}

/**
 * `value` normalized (`URL.href`) when it is an absolute `http:` or `https:`
 * address with a host, else `null` (no `javascript:`, `data:`, relative or
 * protocol-relative path). Internal: the managed-identity card's `href` check.
 */
export function httpUrlOf(value: string | null | undefined): string | null {
	if (!value) return null;
	return parseHttpUrl(value)?.href ?? null;
}
