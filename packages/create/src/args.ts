/** The command line of `create-alxia`, read into what to create. */

/** The command's name, which starts every line it prints to stderr. */
export const NAME = 'create-alxia';

/** The templates, in the order the prompt lists them. */
export const TEMPLATES = [
	'minimal',
	'api',
	'graphql',
	'react-router',
	'product',
] as const;
export type Template = (typeof TEMPLATES)[number];

/** The templates as a sentence: `minimal, api, graphql or react-router`. */
export const TEMPLATE_LIST = `${TEMPLATES.slice(0, -1).join(', ')} or ${TEMPLATES.at(-1)}`;

export function isTemplate(value: string): value is Template {
	return (TEMPLATES as readonly string[]).includes(value);
}

/** The sign-in a template can be written with: none, or Clavix as its identity provider. */
export const AUTHS = ['none', 'clavix'] as const;
export type Auth = (typeof AUTHS)[number];

/** The templates that take `--auth clavix`. */
export const AUTH_TEMPLATES: readonly Template[] = ['graphql', 'react-router'];

export function isAuth(value: string): value is Auth {
	return (AUTHS as readonly string[]).includes(value);
}

/** How many tenants a `product` serves: one, or organisations (not available yet). */
export const TENANCIES = ['single', 'multi'] as const;
export type Tenancy = (typeof TENANCIES)[number];

export function isTenancy(value: string): value is Tenancy {
	return (TENANCIES as readonly string[]).includes(value);
}

/** What the arguments asked for. A missing `dir` or `template` is prompted. */
export interface Options {
	readonly dir?: string;
	readonly template?: Template;
	readonly auth?: Auth;
	readonly tenancy?: Tenancy;
	readonly install: boolean;
	readonly help: boolean;
}

/** The arguments as options, or the message that refuses them. */
export function parseArgs(
	args: readonly string[],
): Options | { readonly error: string } {
	let dir: string | undefined;
	let template: Template | undefined;
	let auth: Auth | undefined;
	let tenancy: Tenancy | undefined;
	let install = true;
	let help = false;
	for (let i = 0; i < args.length; i++) {
		const arg = args[i] as string;
		if (arg === '--help' || arg === '-h') help = true;
		else if (arg === '--no-install') install = false;
		else if (
			arg === '--template' ||
			arg === '-t' ||
			arg.startsWith('--template=')
		) {
			const value = arg.includes('=')
				? arg.slice(arg.indexOf('=') + 1)
				: args[++i];
			if (value === undefined || value === '') {
				return { error: `${arg} needs a template: ${TEMPLATE_LIST}.` };
			}
			if (!isTemplate(value)) {
				return {
					error: `unknown template ${value}: use ${TEMPLATE_LIST}.`,
				};
			}
			template = value;
		} else if (arg === '--auth' || arg.startsWith('--auth=')) {
			const value = arg.includes('=')
				? arg.slice(arg.indexOf('=') + 1)
				: args[++i];
			if (value === undefined || value === '') {
				return { error: `${arg} needs a value: ${AUTHS.join(' or ')}.` };
			}
			if (!isAuth(value)) {
				return {
					error: `unknown auth ${value}: use ${AUTHS.join(' or ')}.`,
				};
			}
			auth = value;
		} else if (arg === '--tenancy' || arg.startsWith('--tenancy=')) {
			const value = arg.includes('=')
				? arg.slice(arg.indexOf('=') + 1)
				: args[++i];
			if (value === undefined || value === '') {
				return { error: `${arg} needs a value: ${TENANCIES.join(' or ')}.` };
			}
			if (!isTenancy(value)) {
				return {
					error: `unknown tenancy ${value}: use ${TENANCIES.join(' or ')}.`,
				};
			}
			tenancy = value;
		} else if (arg.startsWith('-')) return { error: `unknown option ${arg}.` };
		else if (dir === undefined) dir = arg;
		else return { error: `one directory only, given ${dir} and ${arg}.` };
	}
	return {
		...(dir === undefined ? {} : { dir }),
		...(template === undefined ? {} : { template }),
		...(auth === undefined ? {} : { auth }),
		...(tenancy === undefined ? {} : { tenancy }),
		install,
		help,
	};
}
