/** The browsers, in the order they must be tried: Edge, Opera and Chrome on iOS also carry `Chrome` or `Safari`. */
const BROWSERS: ReadonlyArray<readonly [RegExp, string]> = [
	[/\b(?:Edg|EdgA|EdgiOS|Edge)\//, 'Edge'],
	[/\b(?:OPR|OPT|Opera)\//, 'Opera'],
	[/\b(?:Firefox|FxiOS)\//, 'Firefox'],
	[/\b(?:Chrome|CriOS)\//, 'Chrome'],
	[/\bSafari\//, 'Safari'],
];

/** The systems; iOS before macOS (an iPhone says `like Mac OS X`), Android before Linux. */
const SYSTEMS: ReadonlyArray<readonly [RegExp, string]> = [
	[/Windows/, 'Windows'],
	[/iPhone|iPad|iPod/, 'iOS'],
	[/Android/, 'Android'],
	[/Mac OS X|Macintosh/, 'macOS'],
	[/CrOS/, 'ChromeOS'],
	[/Linux|X11/, 'Linux'],
];

const FALLBACK_LENGTH = 40;

const firstMatch = (
	table: ReadonlyArray<readonly [RegExp, string]>,
	ua: string,
): string | undefined => table.find(([re]) => re.test(ua))?.[1];

/** What a device is held as: a phone in a hand, a tablet, or a computer. */
export type DeviceKind = 'phone' | 'tablet' | 'computer';

/** A User-Agent read into its parts; `undefined` for a part it does not name. */
export interface ParsedDevice {
	browser: string | undefined;
	system: string | undefined;
	/** `null` when the agent names no system that tells it. */
	kind: DeviceKind | null;
}

/** What `describeDevice` can be told. Both are optional; the default output is `'Chrome on macOS'`. */
export interface DescribeDeviceOptions {
	/** Joins the browser and the system, `' on '` by default: `' sur '`, `' · '`. */
	separator?: string;
	/** Returned for an agent that names neither a browser nor a system, instead of its first 40 characters: `'Unknown device'`. */
	fallback?: string;
}

function kindOf(text: string, system: string | undefined): DeviceKind | null {
	if (/iPad|Tablet/.test(text)) {
		return 'tablet';
	}
	if (/iPhone|iPod/.test(text)) {
		return 'phone';
	}
	if (system === 'Android') {
		// Android phones say `Mobile`, tablets do not.
		return /\bMobile\b/.test(text) ? 'phone' : 'tablet';
	}
	return system ? 'computer' : null;
}

/**
 * A User-Agent read into its browser, its system and its kind (phone, tablet
 * or computer); `null` for a missing or blank agent, or one that names neither
 * a browser nor a system. The names are product names, not translated.
 */
export function parseDevice(ua: string | null): ParsedDevice | null {
	const text = ua?.trim();
	if (!text) {
		return null;
	}
	const browser = firstMatch(BROWSERS, text);
	const system = firstMatch(SYSTEMS, text);
	if (!browser && !system) {
		return null;
	}
	return { browser, system, kind: kindOf(text, system) };
}

/** The kind of device a User-Agent is: `'phone'`, `'tablet'` or `'computer'`; `null` when it cannot tell. */
export function deviceKind(ua: string | null): DeviceKind | null {
	return parseDevice(ua)?.kind ?? null;
}

/**
 * A User-Agent as words a person reads: `'Chrome on macOS'`. Only the browser
 * or only the system when the other is unknown; `null` for a missing or blank
 * agent; the first 40 characters of an agent that names neither, or
 * `options.fallback`. The names are product names, not translated;
 * `options.separator` replaces the English ` on `.
 */
export function describeDevice(
	ua: string | null,
	options?: DescribeDeviceOptions,
): string | null {
	const text = ua?.trim();
	if (!text) {
		return null;
	}
	const browser = firstMatch(BROWSERS, text);
	const system = firstMatch(SYSTEMS, text);
	if (browser && system) {
		return `${browser}${options?.separator ?? ' on '}${system}`;
	}
	return (
		browser ?? system ?? options?.fallback ?? text.slice(0, FALLBACK_LENGTH)
	);
}
