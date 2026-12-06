import { z } from 'zod';
import { isEmptySecretFile, secretFileProblem } from './secret-file';

/** Where the variables are read from: `process.env` by default. */
export type ClavixEnvSource = Readonly<Record<string, string | undefined>>;

export interface ClavixEnvOptions {
	/** The variables to read. `process.env` by default. */
	readonly source?: ClavixEnvSource;
	/**
	 * Whether `CLAVIX_API_ORIGIN` must be an `https` origin. `NODE_ENV ===
	 * 'production'` of the source by default.
	 */
	readonly production?: boolean;
	/**
	 * `true` when the API verifies Clavix access tokens (it is a resource
	 * server): `CLAVIX_ISSUER`, `CLAVIX_AUDIENCE` and `CLAVIX_API_ORIGIN`
	 * are then required. `false` by default: every variable is optional, and
	 * a partial set is the only error.
	 */
	readonly resource?: boolean;
}

/** One refused variable. */
export interface ClavixEnvIssue {
	/** The variable's name, such as `CLAVIX_CLIENT_SECRET_FILE`. */
	readonly name: string;
	/** What is wrong with it, never its value. */
	readonly message: string;
}

/** Thrown by `clavixEnv()`: every refused variable at once, each by name. */
export class ClavixEnvError extends Error {
	readonly issues: readonly ClavixEnvIssue[];
	constructor(issues: readonly ClavixEnvIssue[]) {
		super(
			`Invalid CLAVIX_* environment:\n${issues.map((i) => `  ${i.message.startsWith(i.name) ? i.message : `${i.name}: ${i.message}`}`).join('\n')}`,
		);
		this.name = 'ClavixEnvError';
		this.issues = issues;
	}
}

/** The Clavix settings of an API, read from its environment. */
export interface ClavixEnv {
	/** `CLAVIX_ISSUER`: the tenant's issuer, `https` (`http` on localhost outside production). */
	readonly issuer: string | undefined;
	/** `CLAVIX_AUDIENCE`: the API's identifier, which a token's `aud` must contain. */
	readonly audience: string | undefined;
	/**
	 * `CLAVIX_API_ORIGIN`: the public origin of the API (scheme and host, no
	 * path), what a DPoP proof's `htu` must start with.
	 */
	readonly origin: string | undefined;
	/** `CLAVIX_SCOPE`: the scope every access token must carry, when set. */
	readonly scope: string | undefined;
	/** `CLAVIX_CLIENT_ID`: the id of the client registered with Clavix. */
	readonly clientId: string | undefined;
	/** `CLAVIX_CLIENT_SECRET_FILE`: the path of the file holding the client secret. */
	readonly clientSecretFile: string | undefined;
	/** `CLAVIX_WEBHOOK_SECRET_FILE`: the path of the file holding the webhook signing secret. */
	readonly webhookSecretFile: string | undefined;
	/** `CLAVIX_MACHINE_CLIENT_ID`: the machine client that calls Clavix's management API. */
	readonly machineClientId: string | undefined;
	/** `CLAVIX_MACHINE_SECRET_FILE`: the path of the file holding its secret. */
	readonly machineSecretFile: string | undefined;
}

/** What `clavixEnv({ resource: true })` gives: the resource server's three settings are set. */
export type ClavixResourceEnv = ClavixEnv & {
	readonly issuer: string;
	readonly audience: string;
	readonly origin: string;
};

// An empty variable counts as unset, as `docker compose` leaves one
// interpolated from nothing.
const optional = (schema: z.ZodType<string, string>) =>
	z
		.string()
		.transform((value) => (value === '' ? undefined : value))
		.pipe(schema.optional())
		.optional();

const secretFile = (name: string) =>
	optional(
		z.string().superRefine((path, ctx) => {
			const problem = secretFileProblem(name, path);
			if (problem !== undefined)
				ctx.addIssue({ code: 'custom', message: problem });
		}),
	);

/**
 * The webhook secret file: an empty or blank one is a placeholder mounted
 * before the webhook is provisioned, so it counts as unset (webhooks off) and
 * logs one warning naming the variable and the path, never the content.
 * Everything else is as strict as `secretFile`.
 */
const webhookSecretFile = (name: string) =>
	z
		.string()
		.transform((path) => {
			if (path !== '' && isEmptySecretFile(path)) {
				console.warn(
					`${name}: the file at ${path} is empty; webhooks are off until it holds the secret`,
				);
				return '';
			}
			return path;
		})
		.pipe(secretFile(name).unwrap())
		.optional();

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

/** `https`; outside production also `http` on localhost, as `clavix()` accepts. */
const issuerOf = (production: boolean) =>
	optional(
		z.url({ protocol: /^https?$/ }).refine(
			(value) => {
				// Not a URL, or not http(s): the checks above already refused it.
				if (!URL.canParse(value)) return true;
				const url = new URL(value);
				if (url.protocol !== 'https:' && url.protocol !== 'http:') return true;
				return (
					url.protocol === 'https:' || (!production && LOCAL.has(url.hostname))
				);
			},
			production
				? 'must be an https URL'
				: 'must be an https URL (http only on localhost)',
		),
	);

const origin = (production: boolean) =>
	optional(
		z.url().refine(
			(value) => {
				const url = new URL(value);
				return (
					url.origin === value && (!production || url.protocol === 'https:')
				);
			},
			production
				? 'must be an https origin (scheme and host, no path or trailing slash)'
				: 'must be an origin (scheme and host, no path or trailing slash)',
		),
	);

/**
 * The zod shape of the `CLAVIX_*` variables, to compose in an app's own
 * `z.object`. Each variable is optional and an empty one counts as unset;
 * a `*_FILE` variable is refused, by name, when it points at a directory,
 * at a missing or unreadable file, or at an empty one (except
 * `CLAVIX_WEBHOOK_SECRET_FILE`: an empty file there counts as unset, with a
 * warning). The rules that look
 * at several variables (a partial set) are `clavixEnv()`'s.
 *
 * ```ts
 * const env = z.object({ PORT: z.coerce.number(), ...clavixEnvShape() }).parse(process.env);
 * ```
 */
export function clavixEnvShape(
	options: { readonly production?: boolean } = {},
) {
	return {
		CLAVIX_ISSUER: issuerOf(options.production ?? false),
		CLAVIX_AUDIENCE: optional(z.string().min(1)),
		CLAVIX_API_ORIGIN: origin(options.production ?? false),
		CLAVIX_SCOPE: optional(z.string().min(1)),
		CLAVIX_CLIENT_ID: optional(z.string().min(1)),
		CLAVIX_CLIENT_SECRET_FILE: secretFile('CLAVIX_CLIENT_SECRET_FILE'),
		CLAVIX_WEBHOOK_SECRET_FILE: webhookSecretFile('CLAVIX_WEBHOOK_SECRET_FILE'),
		CLAVIX_MACHINE_CLIENT_ID: optional(z.string().min(1)),
		CLAVIX_MACHINE_SECRET_FILE: secretFile('CLAVIX_MACHINE_SECRET_FILE'),
	};
}

type Parsed = z.output<z.ZodObject<ReturnType<typeof clavixEnvShape>>>;

/** Every unset name of `names`, as an issue of `whole`'s own wording. */
function missing(
	parsed: Parsed,
	names: readonly (keyof Parsed)[],
	message: (unset: string) => string,
): ClavixEnvIssue[] {
	return names
		.filter((name) => parsed[name] === undefined)
		.map((name) => ({ name, message: message(name) }));
}

/** The rules over several variables. */
function crossChecks(parsed: Parsed, resource: boolean): ClavixEnvIssue[] {
	const issues: ClavixEnvIssue[] = [];
	if (resource) {
		issues.push(
			...missing(
				parsed,
				['CLAVIX_ISSUER', 'CLAVIX_AUDIENCE', 'CLAVIX_API_ORIGIN'],
				() => 'required: the API verifies Clavix access tokens',
			),
		);
	}
	const signIn = ['CLAVIX_CLIENT_ID', 'CLAVIX_CLIENT_SECRET_FILE'] as const;
	const machine = [
		'CLAVIX_MACHINE_CLIENT_ID',
		'CLAVIX_MACHINE_SECRET_FILE',
	] as const;
	for (const pair of [signIn, machine]) {
		const unset = pair.filter((name) => parsed[name] === undefined);
		if (unset.length === 1) {
			issues.push({
				name: unset[0] as string,
				message: `unset while ${pair.find((name) => name !== unset[0])} is set: set both of ${pair.join(', ')}, or none`,
			});
		}
		const some = pair.some((name) => parsed[name] !== undefined);
		if (some && parsed.CLAVIX_ISSUER === undefined && !resource) {
			issues.push({
				name: 'CLAVIX_ISSUER',
				message: `required when ${pair.join(' and ')} are set`,
			});
		}
	}
	return issues;
}

/**
 * The Clavix settings of an API, parsed eagerly: call it once at start-up
 * and a wrong or partial configuration stops the process with one
 * `ClavixEnvError` naming every refused variable (never a value).
 *
 * ```ts
 * const clavixSettings = clavixEnv({ resource: true });
 * ```
 */
export function clavixEnv(
	options: ClavixEnvOptions & { readonly resource: true },
): ClavixResourceEnv;
export function clavixEnv(options?: ClavixEnvOptions): ClavixEnv;
export function clavixEnv(options: ClavixEnvOptions = {}): ClavixEnv {
	const source = options.source ?? process.env;
	const production = options.production ?? source['NODE_ENV'] === 'production';
	const resource = options.resource ?? false;
	const result = z.object(clavixEnvShape({ production })).safeParse(source);
	const issues: ClavixEnvIssue[] = [];
	if (!result.success) {
		for (const issue of result.error.issues) {
			const name = String(issue.path[0] ?? 'CLAVIX_*');
			issues.push({ name, message: issue.message });
		}
	} else {
		issues.push(...crossChecks(result.data, resource));
	}
	if (issues.length > 0 || !result.success) throw new ClavixEnvError(issues);
	const parsed = result.data;
	return {
		issuer: parsed.CLAVIX_ISSUER,
		audience: parsed.CLAVIX_AUDIENCE,
		origin: parsed.CLAVIX_API_ORIGIN,
		scope: parsed.CLAVIX_SCOPE,
		clientId: parsed.CLAVIX_CLIENT_ID,
		clientSecretFile: parsed.CLAVIX_CLIENT_SECRET_FILE,
		webhookSecretFile: parsed.CLAVIX_WEBHOOK_SECRET_FILE,
		machineClientId: parsed.CLAVIX_MACHINE_CLIENT_ID,
		machineSecretFile: parsed.CLAVIX_MACHINE_SECRET_FILE,
	};
}
