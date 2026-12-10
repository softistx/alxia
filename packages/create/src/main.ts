/**
 * The `create-alxia` command: its arguments or answers, the project it
 * writes, what it prints, and its exit code. `index.ts` runs it on the
 * process's own streams; a spec runs it on its own.
 */
import { stat } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import {
	AUTH_TEMPLATES,
	isAuth,
	isTemplate,
	isTenancy,
	NAME,
	parseArgs,
	TEMPLATE_LIST,
	type Template,
	type Tenancy,
} from './args';
import type { Io } from './io';
import { clean, refusal } from './target';
import { alxiaRanges } from './versions';
import { write } from './write';

export { NAME } from './args';
export type { Io } from './io';
export { processIo } from './io';
export { packageName, refusal } from './target';

export const USAGE = `Usage: bunx @softistx/alxia-create [dir] [options]

Writes a new alxia app in dir, which must be empty or not exist yet. Asks
for what is not given.

Options:
  -t, --template <name>  minimal       one route and its test: try alxia in 30 seconds
                         api           spec first: openapi.yaml, generated operations, Zod
                         graphql       a GraphQL API, schema first, on @softistx/graxia
                         react-router  React Router's official template, served by alxia
                         product       one repository: a Clavix-protected GraphQL API and its
                                       React Router BFF (apps/api, apps/ui), Docker and compose
  --no-install           write the files, skip bun install
  --auth <none|clavix>   graphql or react-router: sign in with Clavix (an API that
                         verifies DPoP-bound access tokens; a BFF that signs users in
                         and relays account pictures); none by default
  --tenancy <single|multi>
                         product: single (the default), or multi: organisations, a
                         picker and a switcher, notes scoped to the organisation
  -h, --help             show this help`;

/** Runs the command in `cwd`; resolves to the process's exit code. */
export async function main(
	args: readonly string[],
	cwd: string,
	io: Io,
): Promise<number> {
	const options = parseArgs(args);
	if ('error' in options) {
		io.err(`${NAME}: ${options.error}\n\n${USAGE}`);
		return 1;
	}
	if (options.help) {
		io.out(USAGE);
		return 0;
	}

	const dir =
		options.dir ?? io.ask('Where should the project go?', 'alxia-app');
	if (dir === null) {
		io.err(`${NAME}: cancelled, nothing written.`);
		return 1;
	}
	if (dir === undefined) {
		io.err(
			`${NAME}: no directory given, and no terminal to ask in.\n\n${USAGE}`,
		);
		return 1;
	}
	const template = options.template ?? askTemplate(io);
	if (template === null) {
		io.err(`${NAME}: cancelled, nothing written.`);
		return 1;
	}
	if (typeof template === 'object') {
		io.err(`${NAME}: ${template.error}\n\n${USAGE}`);
		return 1;
	}

	const refusedOption = productRefusal(template, options);
	if (refusedOption) {
		io.err(`${NAME}: ${refusedOption}\n\n${USAGE}`);
		return 1;
	}
	let auth = options.auth ?? 'none';
	if (auth === 'clavix' && !AUTH_TEMPLATES.includes(template)) {
		io.err(
			`${NAME}: --auth clavix is for the ${AUTH_TEMPLATES.join(' and ')} templates only, not ${template}.\n\n${USAGE}`,
		);
		return 1;
	}
	// Asked only along with the template itself: given both, nothing is asked.
	if (options.template === undefined && options.auth === undefined) {
		if (AUTH_TEMPLATES.includes(template)) {
			const answer = io.ask('Sign in with Clavix? none or clavix', 'none');
			if (answer === null) {
				io.err(`${NAME}: cancelled, nothing written.`);
				return 1;
			}
			if (answer !== undefined) {
				if (!isAuth(answer)) {
					io.err(`${NAME}: unknown auth ${answer}: use none or clavix.`);
					return 1;
				}
				auth = answer;
			}
		}
	}

	let tenancy: Tenancy = options.tenancy ?? 'single';
	// Asked only along with the template itself, as the auth is.
	if (
		template === 'product' &&
		options.template === undefined &&
		options.tenancy === undefined
	) {
		const answer = io.ask('Tenancy? single or multi', 'single');
		if (answer === null) {
			io.err(`${NAME}: cancelled, nothing written.`);
			return 1;
		}
		if (answer !== undefined) {
			if (!isTenancy(answer)) {
				io.err(`${NAME}: unknown tenancy ${answer}: use single or multi.`);
				return 1;
			}
			tenancy = answer;
		}
	}

	const target = resolve(cwd, dir);
	const refused = await refusal(target, dir);
	if (refused) {
		io.err(`${NAME}: ${refused}`);
		return 1;
	}

	const existed = (await stat(target).catch(() => undefined)) !== undefined;
	const made = await alxiaRanges()
		.then((alxia) =>
			write(target, template, alxia, io, undefined, auth, tenancy),
		)
		.catch(async (error) => {
			// The directory was empty or absent: what is in it now is ours.
			await clean(target, existed);
			io.err(
				`${NAME}: failed: ${error instanceof Error ? error.message : String(error)}`,
			);
			return false;
		});
	if (!made) return 1;

	let installed = true;
	if (options.install) {
		io.out('\nInstalling dependencies with bun install...');
		installed = (await io.run([process.execPath, 'install'], target)) === 0;
		if (!installed)
			io.err(`${NAME}: bun install failed; the files are written.`);
	}
	io.out(
		done(relative(cwd, target) || '.', template, options.install && installed),
	);
	return installed ? 0 : 1;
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

/** The last thing printed: what was written, and the commands to run next. */
function done(where: string, template: Template, installed: boolean): string {
	const steps = [
		where === '.' ? undefined : `cd ${where}`,
		installed ? undefined : 'bun install',
		'bun dev',
	].filter((step) => step !== undefined);
	return `\nDone: ${where === '.' ? 'this directory' : where} holds the ${template} template. Next:\n\n${steps
		.map((step) => `  ${step}`)
		.join('\n')}\n`;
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
