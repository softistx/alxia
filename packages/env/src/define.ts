import { expectedOf } from './describe';
import { EnvError, type EnvIssue } from './error';
import { readFromFile } from './file';
import { printable } from './redact';
import { collector, described } from './registry';
import { type OutputOf, pathOf, type StandardSchema } from './standard';

const HIDDEN = 'Invalid value (hidden: it is a secret)';

/** The variables, each by its own schema. */
export type EnvShape = Readonly<Record<string, StandardSchema<unknown>>>;

type Flat<T> = { [K in keyof T]: T[K] } & {};

/**
 * What `defineEnv` returns: a schema with a default is a required key, a
 * schema that lets `undefined` through (`.optional()`) an optional one.
 */
export type Env<Shape extends EnvShape> = Flat<
	{
		readonly [K in keyof Shape as undefined extends OutputOf<Shape[K]>
			? never
			: K]: OutputOf<Shape[K]>;
	} & {
		readonly [K in keyof Shape as undefined extends OutputOf<Shape[K]>
			? K
			: never]?: OutputOf<Shape[K]>;
	}
>;

export interface DefineEnvOptions<Shape extends EnvShape> {
	/** Variables printed as `***` by `toJSON`, `inspect` and `toString`, and kept out of every error. */
	readonly secret?: readonly (keyof Shape & string)[];
	/** Where the variables are read from: `Bun.env`, or an object in a test. */
	readonly source?: Readonly<Record<string, string | undefined>>;
	/**
	 * Variables that may be given as `<NAME>_FILE`, the path of a file holding
	 * the value (Docker and Compose secrets). The file must not be readable by
	 * group or others; its content is trimmed and must be one value with no
	 * whitespace inside. Setting both `<NAME>` and `<NAME>_FILE` is an error.
	 */
	readonly fromFile?: readonly (keyof Shape & string)[];
}

function check(
	name: string,
	schema: StandardSchema<unknown>,
	raw: string | undefined,
	secret: boolean,
	into: EnvIssue[],
): unknown {
	const result = schema['~standard'].validate(raw);
	if (result instanceof Promise) {
		throw new TypeError(
			`defineEnv(): the schema of ${name} must validate synchronously`,
		);
	}
	if (result.issues === undefined) return result.value;
	const expected = expectedOf(schema);
	for (const issue of result.issues) {
		// A validator may echo the value it refused, or part of it: a secret
		// that is set keeps its name and type in the error, not its message.
		const message = secret && raw !== undefined ? HIDDEN : issue.message;
		const rest = pathOf(issue.path);
		into.push({ path: rest ? `${name}.${rest}` : name, message, expected });
	}
	return undefined;
}

/**
 * The environment, each variable checked by its own schema — any Standard
 * Schema — once, when this is called. It throws one `EnvError` that lists
 * every missing or invalid variable, never a secret's value, and returns the
 * values frozen and typed. A `secret` prints as `***`.
 *
 * ```ts
 * export const env = defineEnv(
 * 	{ DATABASE_URL: z.url(), PORT: z.coerce.number().default(3000) },
 * 	{ secret: ['DATABASE_URL'] },
 * );
 * // app.decorate({ env })
 * ```
 */
export function defineEnv<const Shape extends EnvShape>(
	shape: Shape,
	options: DefineEnvOptions<Shape> = {},
): Env<Shape> {
	const source = options.source ?? Bun.env;
	const secret = new Set<string>(options.secret);
	const values: Record<string, unknown> = {};
	const issues: EnvIssue[] = [];
	const files = new Set<string>(options.fromFile);
	for (const [name, schema] of Object.entries(shape)) {
		let raw = source[name];
		if (files.has(name)) {
			const read = readFromFile(name, source);
			if ('refusal' in read) {
				issues.push({
					path: name,
					message: read.refusal,
					expected: expectedOf(schema),
				});
				continue;
			}
			raw = read.value;
		}
		const value = check(name, schema, raw, secret.has(name), issues);
		if (value !== undefined) values[name] = value;
	}
	const collecting = collector();
	if (issues.length > 0 && collecting === undefined) throw new EnvError(issues);
	const env = printable(values, secret);
	described.set(env, { shape, secret });
	collecting?.push(env);
	return env as Env<Shape>;
}
