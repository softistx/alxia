/**
 * The pattern of the font files a worker precaches: `fontPrecachePattern`
 * builds it from the file-name stems an application keeps offline, to pass as
 * `precacheAssets` (or to `assetPrecache`). Dependency-free.
 */

/**
 * A regular expression matching `<family>-<8 hash chars>.woff2`, as Vite emits
 * a font into build/client/assets, for each family stem given (`inter-latin`,
 * `bricolage-grotesque-latin-wght-normal`...). A stem matches whole, up to the
 * hash: `inter-latin` does not match `inter-latin-ext-...`. A stem is literal
 * text (regex characters are escaped), and may be a prefix of nothing else.
 * Throws when no family is given.
 */
export function fontPrecachePattern(families: readonly string[]): RegExp {
	if (families.length === 0) {
		throw new Error(
			'fontPrecachePattern(): give at least one font family file stem.',
		);
	}
	const stems = families.map((family) =>
		family.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
	);
	return new RegExp(`^(?:${stems.join('|')})-[\\w-]{8}\\.woff2$`);
}
