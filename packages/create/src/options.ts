/**
 * What the arguments and the prompts decide: the template, its sign-in and
 * its tenancy, resolved or refused. `main.ts` only orchestrates.
 */
import {
	AUTH_TEMPLATES,
	type Auth,
	isAuth,
	isTemplate,
	isTenancy,
	type Options,
	TEMPLATE_LIST,
	type Template,
	type Tenancy,
} from './args';
import type { Io } from './io';

/** What the command writes: the template, with the sign-in and tenancy it takes. */
export interface Resolved {
	readonly template: Template;
	readonly auth: Auth;
	readonly tenancy: Tenancy;
}

/**
 * Why nothing can be written: `usage` says whether the usage text follows the
 * message, and `cancelled` that the user gave up at a prompt.
 */
export type Refused =
	| { readonly cancelled: true }
	| { readonly error: string; readonly usage: boolean };

const refused = (error: string, usage = true): Refused => ({ error, usage });
const CANCELLED: Refused = { cancelled: true };

/** The template, its auth and its tenancy: given, asked, or refused. */
export function resolveOptions(options: Options, io: Io): Resolved | Refused {
	const template = options.template ?? askTemplate(io);
	if (template === null) return CANCELLED;
	if (typeof template === 'object') return refused(template.error);

	const mismatch = productRefusal(template, options);
	if (mismatch) return refused(mismatch);
	if (options.auth === 'clavix' && !AUTH_TEMPLATES.includes(template)) {
		return refused(
			`--auth clavix is for the ${AUTH_TEMPLATES.join(' and ')} templates only, not ${template}.`,
		);
	}
	// Asked only along with the template itself: given both, nothing is asked.
	const askedTogether = options.template === undefined;
	const auth =
		askedTogether &&
		options.auth === undefined &&
		AUTH_TEMPLATES.includes(template)
			? ask(io, 'Sign in with Clavix? none or clavix', 'none', isAuth, (a) =>
					refused(`unknown auth ${a}: use none or clavix.`, false),
				)
			: (options.auth ?? 'none');
	if (typeof auth === 'object') return auth;

	const tenancy =
		askedTogether && options.tenancy === undefined && template === 'product'
			? ask(io, 'Tenancy? single or multi', 'single', isTenancy, (a) =>
					refused(`unknown tenancy ${a}: use single or multi.`, false),
				)
			: (options.tenancy ?? 'single');
	if (typeof tenancy === 'object') return tenancy;
	return { template, auth, tenancy };
}

/** A prompt's answer, its default when the terminal gives none, or why it is refused. */
function ask<T extends string>(
	io: Io,
	question: string,
	fallback: T,
	valid: (answer: string) => answer is T,
	unknown: (answer: string) => Refused,
): T | Refused {
	const answer = io.ask(question, fallback);
	if (answer === null) return CANCELLED;
	if (answer === undefined) return fallback;
	return valid(answer) ? answer : unknown(answer);
}

/** Why the options do not fit `template`, or undefined when they do. */
function productRefusal(
	template: Template,
	options: { auth?: string; tenancy?: string },
): string | undefined {
	if (template !== 'product') {
		return options.tenancy === undefined
			? undefined
			: `--tenancy is for the product template only, not ${template}.`;
	}
	if (options.auth !== undefined) {
		return '--auth is not offered for the product template: Clavix is built in.';
	}
	return undefined;
}

/** The template answered; null when cancelled. */
function askTemplate(io: Io): Template | { error: string } | null {
	const answer = io.ask(`Which template? ${TEMPLATE_LIST}`, 'minimal');
	if (answer === null) return null;
	if (answer === undefined) {
		return { error: 'no --template given, and no terminal to ask in.' };
	}
	return isTemplate(answer)
		? answer
		: { error: `unknown template ${answer}: use ${TEMPLATE_LIST}.` };
}
