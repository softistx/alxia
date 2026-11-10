/**
 * Magic-byte sniffing: the first bytes of an upload must be those of the
 * type it declares. A client that sends `image/png` over an HTML page is
 * refused 415 before anything is stored.
 */

/** How many leading bytes `sniffs` needs. */
export const SNIFF_BYTES = 16;

type Signature = (head: Uint8Array) => boolean;

const at = (head: Uint8Array, offset: number, bytes: readonly number[]) =>
	bytes.every((byte, index) => head[offset + index] === byte);

const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));

/** The signatures this package knows, by content type. */
export const MEDIA_SIGNATURES: Readonly<Record<string, Signature>> = {
	'image/png': (h) =>
		at(h, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
	'image/jpeg': (h) => at(h, 0, [0xff, 0xd8, 0xff]),
	'image/gif': (h) => at(h, 0, ascii('GIF87a')) || at(h, 0, ascii('GIF89a')),
	'image/webp': (h) => at(h, 0, ascii('RIFF')) && at(h, 8, ascii('WEBP')),
	'image/avif': (h) =>
		at(h, 4, ascii('ftyp')) &&
		(at(h, 8, ascii('avif')) || at(h, 8, ascii('avis'))),
	'application/pdf': (h) => at(h, 0, ascii('%PDF-')),
	'audio/mpeg': (h) =>
		at(h, 0, ascii('ID3')) || (h[0] === 0xff && ((h[1] ?? 0) & 0xe0) === 0xe0),
	// ADTS: 12 sync bits, then the layer bits (00), which tells it from MP3.
	'audio/aac': (h) => h[0] === 0xff && ((h[1] ?? 0) & 0xf6) === 0xf0,
	'audio/ogg': (h) => at(h, 0, ascii('OggS')),
	'audio/wav': (h) => at(h, 0, ascii('RIFF')) && at(h, 8, ascii('WAVE')),
	'audio/mp4': (h) => at(h, 4, ascii('ftyp')),
	'video/mp4': (h) => at(h, 4, ascii('ftyp')),
	'video/quicktime': (h) => at(h, 4, ascii('ftyp')) && at(h, 8, ascii('qt  ')),
	'video/webm': (h) => at(h, 0, [0x1a, 0x45, 0xdf, 0xa3]),
};

/** Whether this package can sniff `type`. */
export function canSniff(type: string): boolean {
	return Object.hasOwn(MEDIA_SIGNATURES, type);
}

/** Whether the head of a body is a `type` file. A type nobody can sniff is not. */
export function sniffs(type: string, head: Uint8Array): boolean {
	const signature = Object.hasOwn(MEDIA_SIGNATURES, type)
		? MEDIA_SIGNATURES[type]
		: undefined;
	return signature?.(head) === true;
}
