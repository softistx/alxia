import { readFileSync, statSync } from 'node:fs';

/** What `readFromFile` found: the raw value, a refusal to report, or nothing. */
export type FileRead =
	| { readonly value: string | undefined; readonly missing?: string }
	| { readonly refusal: string };

/**
 * The value of `name` when `<name>_FILE` is set: the file's content, trimmed.
 * A refusal names the variables, never the value nor the path. An empty
 * `<name>_FILE` counts as unset, as `docker compose` leaves it when a
 * variable is interpolated from nothing. With `only`, the plain variable is
 * refused and an unset `<name>_FILE` is returned as `missing`.
 */
export function readFromFile(
	name: string,
	source: Readonly<Record<string, string | undefined>>,
	only = false,
): FileRead {
	const variable = `${name}_FILE`;
	const path = source[variable];
	if (only && source[name] !== undefined) {
		return {
			refusal: `${name} must come from ${variable}, not be set directly: a plain variable shows in \`docker inspect\` and process listings`,
		};
	}
	if (path === undefined || path === '') {
		return only
			? { value: undefined, missing: variable }
			: { value: source[name] };
	}
	if (source[name] !== undefined) {
		return { refusal: `${name} and ${variable} are both set; set one` };
	}
	let text: string;
	try {
		const mode = statSync(path).mode;
		if ((mode & 0o077) !== 0) {
			return {
				refusal: `${variable} is readable by group or others (mode ${(mode & 0o777).toString(8)}); restrict it to its owner, such as chmod 600`,
			};
		}
		text = readFileSync(path, 'utf8');
	} catch {
		return {
			refusal: `${variable} cannot be read: check the path and its permissions`,
		};
	}
	const value = text.trim();
	if (value === '' || /\s/.test(value)) {
		return {
			refusal: `${variable} holds no single value (empty, or with whitespace inside)`,
		};
	}
	return { value };
}
