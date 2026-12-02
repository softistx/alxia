/**
 * The body of a request as text, or `null` when it is longer than `max` bytes
 * (the declared length first, then the bytes actually read, so a lie about the
 * length does not help). Read once: the signature is over exactly these bytes.
 */
export async function readBounded(
	request: Request,
	max: number,
): Promise<string | null> {
	const declared = Number(request.headers.get('content-length'));
	if (Number.isFinite(declared) && declared > max) return null;
	const reader = request.body?.getReader();
	if (reader === undefined) return '';
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > max) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	return Buffer.concat(chunks).toString('utf8');
}
