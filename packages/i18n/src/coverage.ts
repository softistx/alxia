import type { Tree } from './catalogue';
import { has } from './lookup';

export interface CoverageOptions {
	/** Named in the error, e.g. the fallback language. */
	language?: string;
	/** `'throw'` (default) refuses; `'report'` returns the missing codes. */
	onMissing?: 'throw' | 'report';
}

/** The declared `codes` that have no message in `catalogue`, in order. */
export function uncovered(codes: readonly string[], catalogue: Tree): string[] {
	return codes.filter((code) => !has(catalogue, code));
}

/**
 * The load-time coverage check: every declared code needs a text in the
 * fallback language's catalogue, or `catalogueOf`-built catalogues would
 * silently leave it out. Throws naming the missing codes, or with
 * `onMissing: 'report'` returns them. Returns `[]` when all are covered.
 */
export function assertCoverage(
	codes: readonly string[],
	fallback: Tree,
	options: CoverageOptions = {},
): string[] {
	const missing = uncovered(codes, fallback);
	if (missing.length > 0 && options.onMissing !== 'report') {
		const where =
			options.language === undefined ? '' : ` in "${options.language}"`;
		throw new TypeError(
			`translations: ${missing.length} declared code(s) have no text${where}: ${missing.join(', ')}`,
		);
	}
	return missing;
}
