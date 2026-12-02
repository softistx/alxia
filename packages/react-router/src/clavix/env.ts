import {
	OidcEnvError,
	type OidcEnvOptions,
	type OidcEnvSource,
	oidcFromEnv,
} from '../oidc';

/** The issuer's settings, checked, with the extras Clavix adds. */
export interface ClavixSettings extends OidcEnvOptions {
	/** `CLAVIX_AUDIENCE`: the resource (RFC 8707) the access token is for, when it is not the API's GraphQL URL. */
	readonly audience: string | undefined;
}

/** Where the registered addresses default to. */
export interface ClavixDefaults {
	readonly appOrigin: string | undefined;
	readonly callbackPath: string;
	readonly signInPath: string;
}

/**
 * The `CLAVIX_*` variables with their defaults applied: the cookie name
 * `clavix`, and the registered addresses from the app's origin.
 */
export function withDefaults(
	env: Readonly<Record<string, string | undefined>>,
	{ appOrigin, callbackPath, signInPath }: ClavixDefaults,
): Record<string, string | undefined> {
	const origin = appOrigin?.replace(/\/+$/, '');
	return {
		...env,
		CLAVIX_COOKIE_NAME: env['CLAVIX_COOKIE_NAME'] || 'clavix',
		CLAVIX_REDIRECT_URI:
			env['CLAVIX_REDIRECT_URI'] ||
			(origin ? `${origin}${callbackPath}` : undefined),
		CLAVIX_POST_LOGOUT_REDIRECT_URI:
			env['CLAVIX_POST_LOGOUT_REDIRECT_URI'] ||
			(origin ? `${origin}${signInPath}` : undefined),
	};
}

/**
 * Reads and checks `CLAVIX_*` once: every missing or malformed variable is
 * listed in one `OidcEnvError`, never a value. A secret goes in a `_FILE`
 * variable (mode 0600).
 */
export async function readSettings(
	source: Omit<OidcEnvSource, 'prefix'> & {
		readonly env: Readonly<Record<string, string | undefined>>;
	},
): Promise<ClavixSettings> {
	const problems: string[] = [];
	let base: OidcEnvOptions | undefined;
	try {
		base = await oidcFromEnv({ ...source, prefix: 'CLAVIX' });
	} catch (error) {
		if (!(error instanceof OidcEnvError)) throw error;
		problems.push(...error.problems);
	}
	const audience = source.env['CLAVIX_AUDIENCE']?.trim() || undefined;
	if (audience !== undefined) {
		try {
			new URL(audience);
		} catch {
			problems.push('CLAVIX_AUDIENCE is not an absolute URL.');
		}
	}
	if (problems.length > 0 || base === undefined)
		throw new OidcEnvError(problems);
	return { ...base, audience };
}
