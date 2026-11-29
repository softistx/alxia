import type { OidcOptions } from './oidc';

/** Every start-up problem of the environment, in one error. */
export class OidcEnvError extends Error {
	override readonly name = 'OidcEnvError';
	constructor(readonly problems: readonly string[]) {
		super(
			`The OIDC environment is not usable:\n${problems.map((p) => `- ${p}`).join('\n')}`,
		);
	}
}

/** What {@link oidcFromEnv} reads. */
export interface OidcEnvSource {
	/** The variables' prefix. `'OIDC'` by default (`OIDC_ISSUER`, …). */
	readonly prefix?: string | undefined;
	/** The environment; `process.env` by default. */
	readonly env?: Readonly<Record<string, string | undefined>> | undefined;
	/** Reads a secret file; `Bun.file(path).text()` by default. */
	readonly readFile?: ((path: string) => Promise<string>) | undefined;
}

/** What {@link oidcFromEnv} gives: spread it into `oidcClient`. */
export type OidcEnvOptions = Pick<
	OidcOptions,
	| 'issuer'
	| 'clientId'
	| 'clientSecret'
	| 'redirectUri'
	| 'secret'
	| 'name'
	| 'secure'
	| 'postLogoutRedirectUri'
>;

const FALSE = new Set(['false', '0', 'no', 'off']);
const TRUE = new Set(['true', '1', 'yes', 'on']);

/**
 * The relying party's settings from the environment, checked once at start-up:
 * every missing or malformed variable is listed in one `OidcEnvError`, never a
 * secret's value.
 *
 * | variable (prefix `OIDC`) | |
 * | --- | --- |
 * | `OIDC_ISSUER` | required, an `https:` URL (`http:` on loopback) |
 * | `OIDC_CLIENT_ID` | required |
 * | `OIDC_CLIENT_SECRET_FILE` or `OIDC_CLIENT_SECRET` | the secret of a confidential client; none for a public one |
 * | `OIDC_REDIRECT_URI` | required, an absolute URL |
 * | `OIDC_SESSION_SECRET_FILE` or `OIDC_SESSION_SECRET` | required, 32 characters or more |
 * | `OIDC_COOKIE_NAME` | `'oidc'` by default |
 * | `OIDC_SECURE` | `true` by default; `false` for a development over http |
 * | `OIDC_POST_LOGOUT_REDIRECT_URI` | optional, an absolute URL |
 *
 * A `_FILE` variable names a file whose content (without its trailing
 * newline) is the value: prefer it to the plain variable for a secret.
 *
 * @example
 * export const oidc = oidcClient({
 *   ...(await oidcFromEnv()),
 *   scopes: ['profile', 'email', 'offline_access'],
 * });
 */
export async function oidcFromEnv(
	source: OidcEnvSource = {},
): Promise<OidcEnvOptions> {
	const prefix = source.prefix ?? 'OIDC';
	const env = source.env ?? process.env;
	const readFile = source.readFile ?? ((path) => Bun.file(path).text());
	const problems: string[] = [];
	const name = (suffix: string) => `${prefix}_${suffix}`;
	const plain = (suffix: string): string | undefined => {
		const value = env[name(suffix)]?.trim();
		return value ? value : undefined;
	};
	const url = (suffix: string, required: boolean, https: boolean) => {
		const value = plain(suffix);
		if (value === undefined) {
			if (required) problems.push(`${name(suffix)} is not set.`);
			return undefined;
		}
		try {
			const parsed = new URL(value);
			const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(
				parsed.hostname,
			);
			if (https && parsed.protocol !== 'https:' && !loopback) {
				problems.push(`${name(suffix)} must be an https: URL.`);
				return undefined;
			}
			if (!['https:', 'http:'].includes(parsed.protocol)) {
				problems.push(`${name(suffix)} must be an http(s) URL.`);
				return undefined;
			}
		} catch {
			problems.push(`${name(suffix)} is not an absolute URL.`);
			return undefined;
		}
		return value;
	};
	/** A value given directly or through a `_FILE` variable. */
	const secret = async (suffix: string): Promise<string | undefined> => {
		const direct = plain(suffix);
		const file = plain(`${suffix}_FILE`);
		if (direct !== undefined && file !== undefined) {
			problems.push(
				`Set ${name(suffix)} or ${name(`${suffix}_FILE`)}, not both.`,
			);
			return undefined;
		}
		if (file === undefined) return direct;
		try {
			const content = (await readFile(file)).replace(/\r?\n$/, '');
			if (content === '') {
				problems.push(`${name(`${suffix}_FILE`)} names an empty file.`);
				return undefined;
			}
			return content;
		} catch {
			problems.push(
				`${name(`${suffix}_FILE`)} names a file that cannot be read (${file}).`,
			);
			return undefined;
		}
	};

	const issuer = url('ISSUER', true, true);
	const clientId = plain('CLIENT_ID');
	if (clientId === undefined) problems.push(`${name('CLIENT_ID')} is not set.`);
	const clientSecret = await secret('CLIENT_SECRET');
	const redirectUri = url('REDIRECT_URI', true, false);
	const postLogoutRedirectUri = url('POST_LOGOUT_REDIRECT_URI', false, false);
	const sessionSecret = await secret('SESSION_SECRET');
	if (
		sessionSecret === undefined &&
		plain('SESSION_SECRET') === undefined &&
		plain('SESSION_SECRET_FILE') === undefined
	) {
		problems.push(
			`${name('SESSION_SECRET_FILE')} (or ${name('SESSION_SECRET')}) is not set.`,
		);
	} else if (sessionSecret !== undefined && sessionSecret.length < 32) {
		problems.push(
			`The session secret must be 32 characters or more (${name('SESSION_SECRET')}).`,
		);
	}
	const flag = plain('SECURE')?.toLowerCase();
	if (flag !== undefined && !TRUE.has(flag) && !FALSE.has(flag)) {
		problems.push(`${name('SECURE')} must be true or false.`);
	}
	if (problems.length > 0) throw new OidcEnvError(problems);

	return {
		issuer: issuer as string,
		clientId: clientId as string,
		clientSecret,
		redirectUri: redirectUri as string,
		secret: sessionSecret as string,
		name: plain('COOKIE_NAME') ?? 'oidc',
		secure: flag === undefined || !FALSE.has(flag),
		postLogoutRedirectUri,
	};
}
