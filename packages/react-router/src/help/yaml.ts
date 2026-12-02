/**
 * The small YAML a flow's front-matter uses: `key: value` lines, inline
 * lists (`[a, b]`), block lists (`- a`) and block lists of maps
 * (`- key: value`, then the map's other keys indented). Scalars are strings,
 * `true`/`false` or numbers; `"…"` and `'…'` quote one. No anchors, no
 * multi-line scalars: a flow's front-matter has no need of them. Quoting is
 * strict, as in any YAML parser: a quote inside a quoted scalar is escaped.
 */
export type YamlValue =
	| string
	| number
	| boolean
	| readonly YamlValue[]
	| { readonly [key: string]: YamlValue };

/** A syntax error, with its 1-based line in the front-matter. */
export class YamlError extends Error {
	constructor(
		readonly line: number,
		message: string,
	) {
		super(message);
		this.name = 'YamlError';
	}
}

function scalar(text: string, line: number): YamlValue {
	const value = text.trim();
	if (value.startsWith('"') || value.startsWith("'")) {
		const quote = value[0] as string;
		if (value.length < 2 || !value.endsWith(quote)) {
			throw new YamlError(line, `unterminated quoted string: ${value}`);
		}
		const inner = value.slice(1, -1);
		// A strict YAML parser ends the scalar at the first unescaped quote.
		const bare =
			quote === '"' ? /(?:^|[^\\])(?:\\\\)*"/ : /(?:^|[^'])(?:'')*'(?!')/;
		if (bare.test(inner)) {
			throw new YamlError(
				line,
				quote === '"'
					? `bare " inside a double-quoted string (escape it as \\" or use typographic quotes): ${value}`
					: `bare ' inside a single-quoted string (double it as '' or use typographic quotes): ${value}`,
			);
		}
		return quote === '"'
			? inner.replace(/\\(["\\nt])/g, (_, c: string) =>
					c === 'n' ? '\n' : c === 't' ? '\t' : c,
				)
			: inner.replace(/''/g, "'");
	}
	if (value === 'true') return true;
	if (value === 'false') return false;
	if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
	return value;
}

/** Splits on commas outside quotes. */
function splitFlow(text: string): string[] {
	const parts: string[] = [];
	let current = '';
	let quote = '';
	let depth = 0;
	for (const char of text) {
		if (quote) {
			if (char === quote) quote = '';
		} else if (char === '"' || char === "'") quote = char;
		else if (char === '[' || char === '{') depth++;
		else if (char === ']' || char === '}') depth--;
		else if (char === ',' && depth === 0) {
			parts.push(current);
			current = '';
			continue;
		}
		current += char;
	}
	if (current.trim() !== '') parts.push(current);
	return parts;
}

function inline(text: string, line: number): YamlValue {
	const value = text.trim();
	if (value.startsWith('[')) {
		if (!value.endsWith(']'))
			throw new YamlError(line, `unclosed list: ${value}`);
		return splitFlow(value.slice(1, -1)).map((item) => inline(item, line));
	}
	if (value.startsWith('{')) {
		if (!value.endsWith('}'))
			throw new YamlError(line, `unclosed map: ${value}`);
		const map: Record<string, YamlValue> = {};
		for (const pair of splitFlow(value.slice(1, -1))) {
			const [key, rest] = keyValue(pair, line);
			map[key] = inline(rest, line);
		}
		return map;
	}
	return scalar(value, line);
}

function keyValue(text: string, line: number): [string, string] {
	const match = /^\s*([A-Za-z_][\w-]*)\s*:(?:\s+(.*))?$/.exec(text);
	if (!match)
		throw new YamlError(line, `expected "key: value", got: ${text.trim()}`);
	return [match[1] as string, match[2] ?? ''];
}

/** Drops a trailing ` # comment` that is not inside quotes. */
function stripComment(text: string): string {
	let quote = '';
	for (let i = 0; i < text.length; i++) {
		const char = text[i] as string;
		if (quote) {
			if (char === quote) quote = '';
		} else if (char === '"' || char === "'") quote = char;
		else if (char === '#' && (i === 0 || /\s/.test(text[i - 1] as string))) {
			return text.slice(0, i);
		}
	}
	return text;
}

interface Row {
	readonly indent: number;
	readonly text: string;
	readonly line: number;
}

/** The non-blank rows of the source, comments stripped. */
function readRows(source: string, firstLine: number): Row[] {
	const rows: Row[] = [];
	source.split('\n').forEach((raw, index) => {
		const text = stripComment(raw.replace(/\r$/, '')).trimEnd();
		if (text.trim() === '') return;
		if (/^ *\t/.test(text)) {
			throw new YamlError(firstLine + index, 'indent with spaces, not tabs');
		}
		rows.push({
			indent: text.length - text.trimStart().length,
			text: text.trim(),
			line: firstLine + index,
		});
	});
	return rows;
}

/** A cursor over the rows: `block`, `map` and `list` read what is at it. */
class Reader {
	at = 0;
	constructor(readonly rows: Row[]) {}

	get row(): Row | undefined {
		return this.rows[this.at];
	}

	block(indent: number): YamlValue {
		const row = this.row as Row;
		return row.text.startsWith('- ') || row.text === '-'
			? this.list(indent)
			: this.map(indent);
	}

	map(indent: number): Record<string, YamlValue> {
		const result: Record<string, YamlValue> = {};
		for (let row = this.row; row?.indent === indent; row = this.row) {
			if (row.text.startsWith('-')) break;
			const [key, rest] = keyValue(row.text, row.line);
			if (key in result)
				throw new YamlError(row.line, `duplicate key "${key}"`);
			this.at++;
			const next = this.row;
			if (rest !== '') {
				result[key] = inline(rest, row.line);
			} else if (next && next.indent > indent) {
				result[key] = this.block(next.indent);
			} else if (next?.indent === indent && next.text.startsWith('- ')) {
				result[key] = this.list(indent);
			} else {
				result[key] = '';
			}
		}
		return result;
	}

	list(indent: number): YamlValue[] {
		const result: YamlValue[] = [];
		for (let row = this.row; row; row = this.row) {
			if (
				row.indent !== indent ||
				!(row.text.startsWith('- ') || row.text === '-')
			)
				break;
			const rest = row.text.slice(1).trim();
			if (rest === '') {
				this.at++;
				result.push(this.block((this.row as Row).indent));
			} else if (
				/^[A-Za-z_][\w-]*\s*:(\s|$)/.test(rest) &&
				!rest.startsWith('{')
			) {
				// `- key: value`: a map whose first key sits on the dash's line.
				const inner = indent + 2;
				this.rows[this.at] = { indent: inner, text: rest, line: row.line };
				result.push(this.map(inner));
			} else {
				this.at++;
				result.push(inline(rest, row.line));
			}
		}
		return result;
	}
}

/** Parses a front-matter block to a map; `firstLine` offsets error lines. */
export function parseYaml(
	source: string,
	firstLine = 1,
): Record<string, YamlValue> {
	const rows = readRows(source, firstLine);
	if (rows.length === 0) return {};
	const first = rows[0] as Row;
	if (first.indent !== 0)
		throw new YamlError(first.line, 'the first line must not be indented');
	const reader = new Reader(rows);
	const result = reader.block(0);
	const left = reader.row;
	if (left) throw new YamlError(left.line, `unexpected line: ${left.text}`);
	if (Array.isArray(result) || typeof result !== 'object') {
		throw new YamlError(first.line, 'the front-matter must be a map of keys');
	}
	return result as Record<string, YamlValue>;
}
