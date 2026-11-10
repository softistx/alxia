/** The widths a capture is taken at. */
export type CaptureWidth = 360 | 1440;
/** The themes a capture is taken in. */
export type CaptureTheme = 'light' | 'dark';

export const CAPTURE_WIDTHS = [1440, 360] as const;
export const CAPTURE_THEMES = ['light', 'dark'] as const;

/** The file name of one capture variant: `<name>.<width>.<theme>.webp`. */
export function captureFile(
	name: string,
	width: CaptureWidth,
	theme: CaptureTheme,
): string {
	return `${name}.${width}.${theme}.webp`;
}

/**
 * One step's screenshot: the URL of each variant and its alt text. The
 * shape `HelpSheet` of `@softistx/material` takes.
 */
export interface HelpCapture {
	readonly name: string;
	readonly alt: string;
	readonly light: { readonly 360: string; readonly 1440: string };
	readonly dark: { readonly 360: string; readonly 1440: string };
}

/** One numbered step: a `##` section of the flow's Markdown. */
export interface HelpStep {
	/** 1-based, in reading order. */
	readonly index: number;
	readonly title: string;
	/** The section's Markdown, without its heading. */
	readonly body: string;
	readonly capture?: HelpCapture;
}

/** One flow: a file `docs/flows/<role>.<lang>.md`. */
export interface HelpFlow {
	readonly id: string;
	readonly title: string;
	readonly roles: readonly string[];
	/** React Router route ids this flow covers. */
	readonly routes: readonly string[];
	/** The role's overview: shown when no flow covers the screen. */
	readonly overview: boolean;
	readonly lang: string;
	/** The Markdown before the first step. */
	readonly body: string;
	readonly steps: readonly HelpStep[];
	/** The source file, for messages. */
	readonly file: string;
}
