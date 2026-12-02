import { YamlError } from './yaml-error';

/**
 * Where a quote opens or closes at `text[i]`, given the quote `quote` that is
 * open ('' for none). `width` is how many characters the step consumes: 2 for
 * an escaped `\"`-style pair in double quotes or a doubled `''` in single
 * quotes, so a caller skips them. A quote opens only at the start of a token
 * (after a space, `[`, `{`, `,` or `:`), so `Can't` stays a plain scalar.
 */
export function quoteStep(
	text: string,
	i: number,
	quote: string,
): { quote: string; width: number } {
	const char = text[i] as string;
	if (quote === '"') {
		if (char === '\\') return { quote, width: 2 };
		return { quote: char === '"' ? '' : quote, width: 1 };
	}
	if (quote === "'") {
		if (char === "'" && text[i + 1] === "'") return { quote, width: 2 };
		return { quote: char === "'" ? '' : quote, width: 1 };
	}
	if (
		(char === '"' || char === "'") &&
		(i === 0 || /[\s[{,:]/.test(text[i - 1] as string))
	) {
		return { quote: char, width: 1 };
	}
	return { quote: '', width: 1 };
}

const ESCAPES: Record<string, string> = {
	n: '\n',
	t: '\t',
	r: '\r',
	'0': '\0',
	'/': '/',
	'\\': '\\',
	'"': '"',
	a: '\x07',
	b: '\b',
	e: '\x1b',
	f: '\f',
	v: '\v',
	N: '\u0085',
	_: '\u00a0',
	L: '\u2028',
	P: '\u2029',
	' ': ' ',
	'\t': '\t',
};

/** A surrogate half with no partner: Bun.YAML.parse refuses it. */
const LONE_SURROGATE =
	/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/** The hex escapes and their digit counts. */
const HEX: Record<string, number> = { x: 2, u: 4, U: 8 };

/** The value of a quoted scalar; a bare quote or unknown escape is an error. */
export function unquote(value: string, line: number): string {
	const quote = value[0] as string;
	if (value.length < 2 || !value.endsWith(quote)) {
		throw new YamlError(line, `unterminated quoted string: ${value}`);
	}
	const inner = value.slice(1, -1);
	if (quote === "'") {
		if (/(?:^|[^'])(?:'')*'(?!')/.test(inner)) {
			throw new YamlError(
				line,
				`bare ' inside a single-quoted string (double it as '' or use typographic quotes): ${value}`,
			);
		}
		return inner.replace(/''/g, "'");
	}
	let out = '';
	for (let i = 0; i < inner.length; i++) {
		const char = inner[i] as string;
		if (char === '"') {
			throw new YamlError(
				line,
				`bare " inside a double-quoted string (escape it as \\" or use typographic quotes): ${value}`,
			);
		}
		if (char !== '\\') {
			out += char;
			continue;
		}
		const next = inner[++i];
		if (next === undefined) {
			throw new YamlError(
				line,
				`unterminated escape at the end of a double-quoted string: ${value}`,
			);
		}
		const digits = next === undefined ? undefined : HEX[next];
		const hex =
			digits === undefined
				? null
				: new RegExp(`^[0-9a-fA-F]{${digits}}`).exec(inner.slice(i + 1));
		if (hex) {
			const code = Number.parseInt(hex[0], 16);
			if (code > 0x10ffff) {
				throw new YamlError(
					line,
					`escape "\\${next}${hex[0]}" is above U+10FFFF in a double-quoted string: ${value}`,
				);
			}
			out += String.fromCodePoint(code);
			i += hex[0].length;
		} else if (next !== undefined && next in ESCAPES) {
			out += ESCAPES[next];
		} else {
			throw new YamlError(
				line,
				`unknown escape "\\${next ?? ''}" in a double-quoted string: ${value}`,
			);
		}
	}
	const lone = LONE_SURROGATE.exec(out);
	if (lone) {
		const hex = (lone[0].codePointAt(0) as number).toString(16).toUpperCase();
		throw new YamlError(
			line,
			`escape "\\u${hex}" is a lone surrogate in a double-quoted string; write the character itself or a \\U escape: ${value}`,
		);
	}
	return out;
}
