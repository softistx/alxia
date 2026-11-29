import type { OidcOptions } from './types';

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
	/** Gives a secret file's `mode`, to refuse one that group or others can read; `Bun.file(path).stat()` by default. */
	readonly statFile?:
		| ((path: string) => Promise<{ readonly mode: number }>)
		| undefined;
}

/** What {@link oidcFromEnv} gives: spread it into `oidcClient`, with `secure`. */
export type OidcEnvOptions = Pick<
	OidcOptions,
	| 'issuer'
	| 'clientId'
	| 'clientSecret'
	| 'redirectUri'
	| 'secret'
	| 'name'
	| 'postLogoutRedirectUri'
>;

/** What the readers share: data only. */
interface Context {
	readonly env: Readonly<Record<string, string | undefined>>;
	readonly prefix: string;
	readonly problems: string[];
	readonly readFile: (path: string) => Promise<string>;
	readonly statFile: (path: string) => Promise<{ readonly mode: number }>;
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

const named = (context: Context, suffix: string) =>
	`${context.prefix}_${suffix}`;

function plain(context: Context, suffix: string): string | undefined {
	const value = context.env[named(context, suffix)]?.trim();
	return value ? value : undefined;
}

/** A required plain value. */
function required(context: Context, suffix: string): string | undefined {
	const value = plain(context, suffix);
	if (value === undefined) {
		context.problems.push(`${named(context, suffix)} is not set.`);
	}
	return value;
}

/** An absolute `https:` URL, `http:` on loopback only. */
function url(
	context: Context,
	suffix: string,
	mandatory: boolean,
): string | undefined {
	const value = mandatory ? required(context, suffix) : plain(context, suffix);
	if (value === undefined) return undefined;
	const variable = named(context, suffix);
	let parsed: URL;
	try {
		parsed = new URL(value);
	} catch {
		context.problems.push(`${variable} is not an absolute URL.`);
		return undefined;
	}
	if (
		parsed.protocol !== 'https:' &&
		!(parsed.protocol === 'http:' && LOOPBACK.has(parsed.hostname))
	) {
		context.problems.push(`${variable} must be an https: URL.`);
		return undefined;
	}
	return value;
}

/** A value given directly or through a `_FILE` variable, named by the one it came from. */
async function secret(
	context: Context,
	suffix: string,
	mandatory: boolean,
): Promise<{ value: string; variable: string } | undefined> {
	const direct = plain(context, suffix);
	const fileSuffix = `${suffix}_FILE`;
	const path = plain(context, fileSuffix);
	if (direct !== undefined && path !== undefined) {
		context.problems.push(
			`Set ${named(context, suffix)} or ${named(context, fileSuffix)}, not both.`,
		);
		return undefined;
	}
	if (path === undefined) {
		if (direct !== undefined) {
			return { value: direct, variable: named(context, suffix) };
		}
		if (mandatory) {
			context.problems.push(
				`${named(context, fileSuffix)} (or ${named(context, suffix)}) is not set.`,
			);
		}
		return undefined;
	}
	const variable = named(context, fileSuffix);
	let text: string;
	try {
		const { mode } = await context.statFile(path);
		if ((mode & 0o077) !== 0) {
			context.problems.push(
				`${variable} names a file readable by group or others (mode ${(mode & 0o777).toString(8)}); restrict it to its owner, such as chmod 600.`,
			);
			return undefined;
		}
		text = await context.readFile(path);
	} catch {
		context.problems.push(
			`${variable} names a file that cannot be read: check the path and its permissions.`,
		);
		return undefined;
	}
	const value = text.trim();
	if (value === '') {
		context.problems.push(`${variable} names an empty file.`);
		return undefined;
	}
	if (/\s/.test(value)) {
		context.problems.push(
			`${variable} names a file with whitespace inside: it must hold one value.`,
		);
		return undefined;
	}
	return { value, variable };
}

/**
 * The relying party's settings from the environment, checked once at start-up:
 * every missing or malformed variable is listed in one `OidcEnvError`, never a
 * secret's value. `secure` is not read from the environment: give it to
 * `oidcClient` yourself (`secure: !import.meta.env.DEV`).
 *
 * | variable (prefix `OIDC`) | |
 * | --- | --- |
 * | `OIDC_ISSUER` | required, an `https:` URL (`http:` on loopback) |
 * | `OIDC_CLIENT_ID` | required |
 * | `OIDC_CLIENT_SECRET_FILE` or `OIDC_CLIENT_SECRET` | the secret of a confidential client; none for a public one |
 * | `OIDC_REDIRECT_URI` | required, an `https:` URL (`http:` on loopback) |
 * | `OIDC_SESSION_SECRET_FILE` or `OIDC_SESSION_SECRET` | required, 32 characters or more |
 * | `OIDC_COOKIE_NAME` | `'oidc'` by default |
 * | `OIDC_POST_LOGOUT_REDIRECT_URI` | optional, an `https:` URL (`http:` on loopback) |
 *
 * A `_FILE` variable names a file whose trimmed content is the value, and
 * that only its owner can read (no group or other permission bit), with no
 * whitespace inside; a message never prints the path. Prefer it to the plain
 * variable for a secret.
 *
 * @example
 * export const oidc = oidcClient({
 *   ...(await oidcFromEnv()),
 *   secure: !import.meta.env.DEV,
 *   scopes: ['profile', 'email', 'offline_access'],
 * });
 */
export async function oidcFromEnv(
	source: OidcEnvSource = {},
): Promise<OidcEnvOptions> {
	const context: Context = {
		env: source.env ?? process.env,
		prefix: source.prefix ?? 'OIDC',
		problems: [],
		readFile: source.readFile ?? ((path) => Bun.file(path).text()),
		statFile: source.statFile ?? ((path) => Bun.file(path).stat()),
	};
	const issuer = url(context, 'ISSUER', true);
	const clientId = required(context, 'CLIENT_ID');
	const clientSecret = await secret(context, 'CLIENT_SECRET', false);
	const redirectUri = url(context, 'REDIRECT_URI', true);
	const postLogoutRedirectUri = url(context, 'POST_LOGOUT_REDIRECT_URI', false);
	const session = await secret(context, 'SESSION_SECRET', true);
	if (session !== undefined && session.value.length < 32) {
		context.problems.push(
			`The session secret must be 32 characters or more (${session.variable}).`,
		);
	}
	if (
		context.problems.length > 0 ||
		issuer === undefined ||
		clientId === undefined ||
		redirectUri === undefined ||
		session === undefined
	) {
		throw new OidcEnvError(context.problems);
	}
	return {
		issuer,
		clientId,
		clientSecret: clientSecret?.value,
		redirectUri,
		secret: session.value,
		name: plain(context, 'COOKIE_NAME') ?? 'oidc',
		postLogoutRedirectUri,
	};
}
