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
