import { FlowFormatError, langOfFile, parseFlow } from './parse-flow';
import {
	CAPTURE_WIDTHS,
	captureFile,
	type HelpCapture,
	type HelpFlow,
} from './types';

/**
 * What `import.meta.glob` gives for the flows and their captures, in the
 * app's own module (the glob must be written there, Vite reads it
 * statically):
 *
 * ```ts
 * loadHelpFlows({
 *   docs: import.meta.glob('/docs/flows/*.md', { query: '?raw', import: 'default', eager: true }),
 *   captures: import.meta.glob('/docs/flows/captures/*.webp', { query: '?url', import: 'default', eager: true }),
 *   lang: 'fr',
 * })
 * ```
 */
export interface LoadHelpFlowsOptions {
	/** The flow files' sources, by path. */
	readonly docs: Readonly<Record<string, string>>;
	/** The captures' URLs, by path. */
	readonly captures: Readonly<Record<string, string>>;
	/** The user's language: its flows are loaded. */
	readonly lang: string;
	/** Fills the flow ids `lang` has no file for (ids must match across languages). Default: none. */
	readonly fallbackLang?: string;
}

/** The flows of one language, ready for `useHelpFlows`. */
export interface HelpFlows {
	readonly lang: string;
	readonly flows: readonly HelpFlow[];
	/** Every role that has a flow, in the order of the files. */
	readonly roles: readonly string[];
}

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/**
 * Parses and validates the flows of a language and resolves each step's
 * capture to its four URLs. Throws a `FlowFormatError` (file, line, what is
 * wrong) on the first bad file, a missing capture variant included, so a
 * broken doc fails the build or the first render rather than the help panel.
 */
export function loadHelpFlows(options: LoadHelpFlowsOptions): HelpFlows {
	const urls = new Map<string, string>();
	for (const [path, url] of Object.entries(options.captures)) {
		urls.set(baseName(path), url);
	}
	const wanted = [options.lang, options.fallbackLang].filter(
		(lang): lang is string => lang !== undefined,
	);
	const byId = new Map<string, HelpFlow>();
	const ids = new Map<string, string>();

	for (const [path, source] of Object.entries(options.docs).sort(([a], [b]) =>
		a < b ? -1 : a > b ? 1 : 0,
	)) {
		const lang = langOfFile(path);
		if (lang === undefined || !wanted.includes(lang)) continue;
		const parsed = parseFlow(source, path);
		const previous = ids.get(`${lang}:${parsed.id}`);
		if (previous !== undefined) {
			throw new FlowFormatError(
				path,
				`flow id "${parsed.id}" is already used by ${previous}`,
			);
		}
		ids.set(`${lang}:${parsed.id}`, path);
		const captures = new Map<number, HelpCapture>();
		for (const raw of parsed.captures) {
			const variant = (width: 360 | 1440, theme: 'light' | 'dark') => {
				const file = captureFile(raw.name, width, theme);
				const url = urls.get(file);
				if (url === undefined) {
					throw new FlowFormatError(
						path,
						`capture file ${file} is missing from docs/flows/captures/`,
					);
				}
				return url;
			};
			const [wide, narrow] = CAPTURE_WIDTHS;
			captures.set(raw.step, {
				name: raw.name,
				alt: raw.alt,
				light: { 1440: variant(wide, 'light'), 360: variant(narrow, 'light') },
				dark: { 1440: variant(wide, 'dark'), 360: variant(narrow, 'dark') },
			});
		}
		const flow: HelpFlow = {
			id: parsed.id,
			title: parsed.title,
			roles: parsed.roles,
			routes: parsed.routes,
			overview: parsed.overview,
			lang,
			body: parsed.body,
			file: path,
			steps: parsed.steps.map((step) => {
				const capture = captures.get(step.index);
				return capture ? { ...step, capture } : step;
			}),
		};
		// The wanted language wins; the fallback only fills the ids it lacks.
		const held = byId.get(flow.id);
		if (
			held === undefined ||
			(held.lang !== options.lang && lang === options.lang)
		) {
			byId.set(flow.id, flow);
		}
	}

	const flows = [...byId.values()];
	const roles = [...new Set(flows.flatMap((flow) => flow.roles))];
	return { lang: options.lang, flows, roles };
}
