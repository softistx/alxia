import { parseYaml, type YamlValue, YamlError } from './yaml';
import type { HelpFlow } from './types';

/** A flow file the format refuses; the message names the file and line. */
export class FlowFormatError extends Error {
	constructor(
		readonly file: string,
		message: string,
		readonly line?: number,
	) {
		super(`${file}${line === undefined ? '' : `:${line}`}: ${message}`);
		this.name = 'FlowFormatError';
	}
}

/** A capture reference of the front-matter: the step it belongs to. */
export interface RawCapture {
	readonly step: number;
	readonly name: string;
	readonly alt: string;
}

/** What a flow file says before its captures are resolved to URLs. */
export interface ParsedFlow extends Omit<HelpFlow, 'steps'> {
	readonly steps: readonly {
		readonly index: number;
		readonly title: string;
		readonly body: string;
	}[];
	readonly captures: readonly RawCapture[];
}

const ID = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/;
const CAPTURE_NAME = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;
const KNOWN = ['id', 'title', 'roles', 'routes', 'overview', 'captures'];

function fail(file: string, message: string, line?: number): never {
	throw new FlowFormatError(file, message, line);
}

function strings(
	file: string,
	key: string,
	value: YamlValue | undefined,
	required: boolean,
): string[] {
	if (value === undefined) {
		if (required) fail(file, `front-matter "${key}" is missing`);
		return [];
	}
	if (
		!Array.isArray(value) ||
		value.some((item) => typeof item !== 'string' || item === '')
	) {
		fail(
			file,
			`front-matter "${key}" must be a list of non-empty strings, e.g. ${key}: [a, b]`,
		);
	}
	return value as string[];
}

/** `<role>.<lang>.md` → its language, or undefined when the name has none. */
export function langOfFile(file: string): string | undefined {
	return /(?:^|\/)[^/]+\.([a-z]{2}(?:-[A-Za-z0-9]+)?)\.md$/.exec(file)?.[1];
}

/** Splits the file into its front-matter text and its Markdown. */
function splitFrontMatter(text: string, file: string) {
	const open = /^---[ \t]*\n/.exec(text);
	if (!open)
		fail(file, 'the file must start with a "---" front-matter block', 1);
	const rest = text.slice(open[0].length);
	const close = /^---[ \t]*$/m.exec(rest);
	if (!close) fail(file, 'the front-matter is not closed by a "---" line');
	return {
		head: rest.slice(0, close.index),
		markdown: rest.slice(close.index + close[0].length).replace(/^\n/, ''),
	};
}

/** Validates the front-matter keys other than the captures. */
function readHead(head: string, file: string) {
	let data: Record<string, YamlValue>;
	try {
		data = parseYaml(head, 2);
	} catch (error) {
		if (error instanceof YamlError) fail(file, error.message, error.line);
		throw error;
	}
	for (const key of Object.keys(data)) {
		if (!KNOWN.includes(key)) {
			fail(
				file,
				`unknown front-matter key "${key}" (known: ${KNOWN.join(', ')})`,
			);
		}
	}
	const { id, title, overview } = data;
	if (typeof id !== 'string' || !ID.test(id)) {
		fail(
			file,
			'front-matter "id" is required: lowercase words joined by - _ or .',
		);
	}
	if (typeof title !== 'string' || title.trim() === '') {
		fail(file, 'front-matter "title" is required');
	}
	const roles = strings(file, 'roles', data['roles'], true);
	if (roles.length === 0)
		fail(file, 'front-matter "roles" lists at least one role');
	const routes = strings(file, 'routes', data['routes'], false);
	if (overview !== undefined && typeof overview !== 'boolean') {
		fail(file, 'front-matter "overview" is true or false');
	}
	if (overview !== true && routes.length === 0) {
		fail(
			file,
			'front-matter "routes" lists the route ids the flow covers (or set overview: true)',
		);
	}
	return {
		id,
		title: title.trim(),
		roles,
		routes,
		overview: overview === true,
		captureRows: data['captures'],
	};
}

/** The `##` sections of the Markdown, outside fenced code. */
function splitSteps(markdown: string) {
	let fence = '';
	const intro: string[] = [];
	const steps: { title: string; body: string[] }[] = [];
	for (const line of markdown.split('\n')) {
		const marker = /^\s*(```+|~~~+)/.exec(line)?.[1];
		if (marker) {
			if (fence === '') fence = marker[0] as string;
			else if (marker.startsWith(fence)) fence = '';
		}
		const heading = fence === '' ? /^##\s+(.+?)\s*#*\s*$/.exec(line) : null;
		if (heading) steps.push({ title: heading[1] as string, body: [] });
		else (steps.at(-1)?.body ?? intro).push(line);
	}
	return { intro, steps };
}

/** Validates the `captures` list against the number of steps. */
function readCaptures(
	rows: YamlValue | undefined,
	stepCount: number,
	file: string,
): RawCapture[] {
	const captures: RawCapture[] = [];
	if (rows === undefined) return captures;
	if (!Array.isArray(rows)) {
		fail(file, 'front-matter "captures" must be a list of { step, name, alt }');
	}
	for (const row of rows) {
		if (typeof row !== 'object' || row === null || Array.isArray(row)) {
			fail(file, 'each capture is a map: - step: 1, name: open-form, alt: …');
		}
		const { step, name, alt } = row as Record<string, YamlValue>;
		if (
			typeof step !== 'number' ||
			!Number.isInteger(step) ||
			step < 1 ||
			step > stepCount
		) {
			fail(
				file,
				`capture step ${String(step)} is not a step of this flow (it has ${stepCount})`,
			);
		}
		if (typeof name !== 'string' || !CAPTURE_NAME.test(name)) {
			fail(
				file,
				`capture name ${JSON.stringify(name)} must be lowercase words joined by - or _ (no extension, width or theme)`,
			);
		}
		if (typeof alt !== 'string' || alt.trim() === '') {
			fail(file, `capture "${name}" needs an "alt" text`);
		}
		if (captures.some((c) => c.step === step)) {
			fail(file, `step ${step} has two captures; a step has one`);
		}
		captures.push({ step, name, alt });
	}
	return captures;
}

/** Parses one flow file; throws a `FlowFormatError` naming file and line. */
export function parseFlow(source: string, file: string): ParsedFlow {
	const lang = langOfFile(file);
	if (lang === undefined) {
		fail(file, 'the file name must be <role>.<lang>.md, e.g. editor.fr.md');
	}
	const text = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
	const { head, markdown } = splitFrontMatter(text, file);
	const { captureRows, ...meta } = readHead(head, file);
	const { intro, steps } = splitSteps(markdown);
	return {
		...meta,
		lang,
		body: intro.join('\n').trim(),
		steps: steps.map((step, i) => ({
			index: i + 1,
			title: step.title,
			body: step.body.join('\n').trim(),
		})),
		captures: readCaptures(captureRows, steps.length, file),
		file,
	};
}
