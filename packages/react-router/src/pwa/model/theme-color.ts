/**
 * The colour a manifest's `theme_color` and a `theme-color` meta need: a hex
 * string (neither reads CSS variables or `oklch()`). `themeColorHex` converts
 * a theme's colour token, written as `#rgb`, `#rrggbb` or `oklch(L C H)`.
 * Dependency-free.
 */

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const OKLCH =
	/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*(?:\/\s*[\d.]+%?\s*)?\)$/i;

const channel = (linear: number): string => {
	const clamped = Math.min(1, Math.max(0, linear));
	const encoded =
		clamped <= 0.0031308
			? 12.92 * clamped
			: 1.055 * clamped ** (1 / 2.4) - 0.055;
	return Math.round(encoded * 255)
		.toString(16)
		.padStart(2, '0');
};

/**
 * `#rrggbb` (lowercase) for a colour token: `#rgb` is expanded, `#rrggbb` is
 * lowercased, `oklch(0.46 0.1135 276.35)` is converted to sRGB (out-of-gamut
 * channels clamp). Throws on any other form.
 */
export function themeColorHex(token: string): string {
	const value = token.trim();
	if (HEX.test(value)) {
		const digits = value.slice(1).toLowerCase();
		return digits.length === 3
			? `#${[...digits].map((d) => d + d).join('')}`
			: `#${digits}`;
	}
	const match = OKLCH.exec(value);
	if (!match) {
		throw new Error(
			`themeColorHex(): "${token}" is neither #rgb, #rrggbb nor oklch(L C H).`,
		);
	}
	const lightness = Number(match[1]) / (match[2] === '%' ? 100 : 1);
	const chroma = Number(match[3]);
	const hue = (Number(match[4]) * Math.PI) / 180;
	const a = chroma * Math.cos(hue);
	const b = chroma * Math.sin(hue);
	const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const red = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
	const green = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
	const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
	return `#${channel(red)}${channel(green)}${channel(blue)}`;
}

/**
 * The manifest/meta colours of a theme's tokens: each token converted by
 * `themeColorHex`, the keys kept.
 */
export function themeColors<const T extends Record<string, string>>(
	tokens: T,
): { [K in keyof T]: string } {
	return Object.fromEntries(
		Object.entries(tokens).map(([key, token]) => [key, themeColorHex(token)]),
	) as { [K in keyof T]: string };
}
