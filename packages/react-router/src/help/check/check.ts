import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { FlowFormatError, langOfFile, parseFlow } from '../parse-flow';
import { CAPTURE_THEMES, CAPTURE_WIDTHS, captureFile } from '../types';
import { flattenRoutes, matchesIgnore, type RouteEntry } from './routes';

export interface CheckHelpOptions {
	/** The app's root. Default: the current directory. */
	readonly root?: string;
	/** The route config file. Default: `app/routes.ts`. */
	readonly routes?: string;
	/** The flows folder. Default: `docs/flows`. */
	readonly flows?: string;
	/** Route ids (with `*`) that need no flow: resource routes, redirects. */
	readonly ignore?: readonly string[];
	/** The routes, instead of reading `routes`: a spec's or a custom loader's. */
	readonly config?: readonly RouteEntry[];
}

export interface HelpProblem {
	readonly kind:
		| 'uncovered-route'
		| 'unknown-route'
		| 'missing-capture'
		| 'bad-flow'
		| 'unused-ignore';
	readonly message: string;
}

export interface CheckHelpResult {
	readonly ok: boolean;
	readonly problems: readonly HelpProblem[];
	readonly flows: number;
	readonly screens: number;
}

/** The route config of an app: its default export, awaited. */
export async function readRouteConfig(
	file: string,
): Promise<readonly RouteEntry[]> {
	const module = (await import(pathToFileURL(file).href)) as {
		default?: unknown;
	};
	const config = await module.default;
	if (!Array.isArray(config)) {
		throw new Error(
			`${file}: the default export must be the route config (an array)`,
		);
	}
	return config as RouteEntry[];
}

/**
 * Checks the flows against the routes and the captures:
 * - every screen route (no children, not ignored) is cited by a flow, or sits
 *   under a layout a flow cites (as `resolveHelp` does at runtime);
 * - every route a flow cites exists;
 * - every capture a flow cites has its four WebP variants;
 * - every flow file parses (the format errors are reported, not thrown).
 */
export async function checkHelp(
	options: CheckHelpOptions = {},
): Promise<CheckHelpResult> {
	const root = resolve(options.root ?? '.');
	const flowsDir = resolve(root, options.flows ?? 'docs/flows');
	const ignore = options.ignore ?? [];
	const entries =
		options.config ??
		(await readRouteConfig(resolve(root, options.routes ?? 'app/routes.ts')));
	const routes = flattenRoutes(entries);
	const known = new Set(routes.map((route) => route.id));
	const problems: HelpProblem[] = [];
	const cited = new Set<string>();

	const files = existsSync(flowsDir)
		? readdirSync(flowsDir)
				.filter(
					(name) => name.endsWith('.md') && langOfFile(name) !== undefined,
				)
				.sort()
		: [];
	let flows = 0;
	const flowIds = new Map<string, string>();
	for (const name of files) {
		const path = join(flowsDir, name);
		const shown = `${options.flows ?? 'docs/flows'}/${name}`;
		let flow: ReturnType<typeof parseFlow>;
		try {
			flow = parseFlow(readFileSync(path, 'utf8'), shown);
		} catch (error) {
			if (error instanceof FlowFormatError) {
				problems.push({ kind: 'bad-flow', message: error.message });
				continue;
			}
			throw error;
		}
		flows++;
		const idKey = `${flow.lang}:${flow.id}`;
		const other = flowIds.get(idKey);
		if (other === undefined) flowIds.set(idKey, shown);
		else {
			problems.push({
				kind: 'bad-flow',
				message: `${shown}: flow id "${flow.id}" is already used by ${other}`,
			});
		}
		for (const id of flow.routes) {
			cited.add(id);
			if (!known.has(id)) {
				problems.push({
					kind: 'unknown-route',
					message: `${shown}: cites route "${id}", which is not in the route config`,
				});
			}
		}
		for (const capture of flow.captures) {
			for (const width of CAPTURE_WIDTHS) {
				for (const theme of CAPTURE_THEMES) {
					const file = captureFile(capture.name, width, theme);
					if (!existsSync(join(flowsDir, 'captures', file))) {
						problems.push({
							kind: 'missing-capture',
							message: `${shown}: capture ${file} is missing from ${options.flows ?? 'docs/flows'}/captures/`,
						});
					}
				}
			}
		}
	}

	const screens = routes.filter((route) => route.screen);
	for (const screen of screens) {
		const covered =
			cited.has(screen.id) || screen.ancestors.some((id) => cited.has(id));
		if (!covered && !matchesIgnore(screen.id, ignore)) {
			problems.push({
				kind: 'uncovered-route',
				message: `route "${screen.id}" is covered by no flow: cite it in a flow's routes, or add it to the ignore list`,
			});
		}
	}
	for (const pattern of ignore) {
		if (!routes.some((route) => matchesIgnore(route.id, [pattern]))) {
			problems.push({
				kind: 'unused-ignore',
				message: `ignore "${pattern}" matches no route`,
			});
		}
	}
	return {
		ok: problems.length === 0,
		problems,
		flows,
		screens: screens.length,
	};
}
