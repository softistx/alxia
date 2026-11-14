/** An error code, `<area>.errors.<slug>`. */
export type Code<
	Area extends string,
	Slug extends string,
> = `${Area}.errors.${Slug}`;

/**
 * An area's error codes as `<area>.errors.<slug>` literals, with their union
 * type. Write the area and the slugs as literals, so that a tool reading
 * the calls can find them: `defineCodes('nodes', ['not-found'])`.
 */
export function defineCodes<
	const Area extends string,
	const Slugs extends readonly string[],
>(area: Area, slugs: Slugs): readonly Code<Area, Slugs[number]>[] {
	return slugs.map((slug) => `${area}.errors.${slug}` as const);
}
