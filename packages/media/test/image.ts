/** Real pictures for the image specs: a BMP drawn here, re-encoded by `Bun.Image`. */

/** A `width` × `height` picture of a gradient, as an uncompressed 24-bit BMP. */
function bmp(width: number, height: number): Uint8Array<ArrayBuffer> {
	const row = Math.ceil((width * 3) / 4) * 4;
	const size = 54 + row * height;
	const bytes = new Uint8Array(size);
	const view = new DataView(bytes.buffer);
	bytes.set([0x42, 0x4d]);
	view.setUint32(2, size, true);
	view.setUint32(10, 54, true);
	view.setUint32(14, 40, true);
	view.setInt32(18, width, true);
	view.setInt32(22, height, true);
	view.setUint16(26, 1, true);
	view.setUint16(28, 24, true);
	view.setUint32(34, row * height, true);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const at = 54 + y * row + x * 3;
			bytes[at] = (x * 255) / width;
			bytes[at + 1] = (y * 255) / height;
			bytes[at + 2] = 128;
		}
	}
	return bytes;
}

/** A real picture, `width` × `height`, in `format`. */
export async function picture(
	width: number,
	height: number,
	format: 'png' | 'jpeg' | 'webp' = 'png',
): Promise<Uint8Array<ArrayBuffer>> {
	const encoded = await new Bun.Image(bmp(width, height))[format]().bytes();
	return new Uint8Array(encoded);
}

/** What `Bun.Image` reads of some bytes: their format and dimensions. */
export async function described(bytes: Uint8Array) {
	const { format, width, height } = await new Bun.Image(bytes).metadata();
	return { format, width, height };
}
