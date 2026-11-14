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

/**
 * A User-Agent as words a person reads: `'Chrome on macOS'`. Only the browser
 * or only the system when the other is unknown; `null` for a missing or blank
 * agent; the first 40 characters of an agent that names neither. The names
 * are product names, not translated.
 */
export function describeDevice(ua: string | null): string | null {
	const text = ua?.trim();
	if (!text) {
		return null;
	}
	const browser = firstMatch(BROWSERS, text);
	const system = firstMatch(SYSTEMS, text);
	if (browser && system) {
		return `${browser} on ${system}`;
	}
	return browser ?? system ?? text.slice(0, FALLBACK_LENGTH);
}
