import { z } from 'zod';
import { isUuid } from './ids';

/**
 * A cursor that cannot be read, or that was made under other filters; named and
 * coded as `@softistx/mongo`'s is.
 */
class InvalidCursorError extends Error {
	override readonly name = 'InvalidCursorError';
	readonly code = 'INVALID_CURSOR';
}

const content = z.strictObject({
	at: z.iso.datetime(),
	id: z.string().refine(isUuid),
	scope: z.string(),
});

/** Where the next page starts: after the entry `(at, id)`, under `scope`. */
export function encodeCursor(
	last: { at: Date; id: string },
	scope: string,
): string {
	const at = last.at.toISOString();
	return Buffer.from(JSON.stringify({ at, id: last.id, scope })).toString(
		'base64url',
	);
}

export function decodeCursor(cursor: string, scope: string) {
	let read: z.infer<typeof content>;
	try {
		read = content.parse(
			JSON.parse(Buffer.from(cursor, 'base64url').toString()),
		);
	} catch (cause) {
		throw new InvalidCursorError('Invalid cursor: it cannot be decoded', {
			cause,
		});
	}
	if (read.scope !== scope) {
		throw new InvalidCursorError('Invalid cursor: made under other filters');
	}
	return { at: new Date(read.at), id: read.id };
}
