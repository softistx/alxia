/** Reading an upload's body: an idle deadline on each read, and no copy of what is held. */

import { MediaRefusal } from './refusal';

/** The bytes of `chunks` as one array. */
export function joined(
	chunks: readonly Uint8Array[],
	length: number,
): Uint8Array {
	const out = new Uint8Array(length);
	let at = 0;
	for (const chunk of chunks) {
		out.set(chunk, at);
		at += chunk.length;
	}
	return out;
}

/**
 * One read of the body within an idle deadline: a client that sends nothing
 * for `ms` is refused `stalled`, and the deadline starts over at each chunk.
 */
async function readWithin(
	reader: ReadableStreamDefaultReader<Uint8Array>,
	ms: number,
) {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const stalled = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new MediaRefusal('stalled')), ms);
	});
	try {
		return await Promise.race([reader.read(), stalled]);
	} finally {
		clearTimeout(timer);
	}
}

/** Reads chunks until `bytes` are held, or the body ends. */
export async function readHead(
	reader: ReadableStreamDefaultReader<Uint8Array>,
	bytes: number,
	idleMs: number,
) {
	const chunks: Uint8Array[] = [];
	let length = 0;
	let done = false;
	while (length < bytes && !done) {
		const step = await readWithin(reader, idleMs);
		if (step.done) done = true;
		else if (step.value.length > 0) {
			chunks.push(step.value);
			length += step.value.length;
		}
	}
	return { chunks, length, done };
}

/**
 * The chunks already read, then the rest of the body, as one stream.
 * `stalled()` says whether it was cancelled while it waited on the client:
 * the bucket's idle deadline then fell on the client's side, not its own.
 */
export function resumed(
	chunks: readonly Uint8Array[],
	reader?: ReadableStreamDefaultReader<Uint8Array>,
): { readonly body: ReadableStream<Uint8Array>; stalled(): boolean } {
	let next = 0;
	let reading = false;
	let stalled = false;
	const body = new ReadableStream<Uint8Array>({
		async pull(controller) {
			const held = chunks[next];
			if (held !== undefined) {
				next += 1;
				controller.enqueue(held);
				return;
			}
			if (reader === undefined) {
				controller.close();
				return;
			}
			reading = true;
			try {
				const step = await reader.read();
				if (step.done) controller.close();
				else controller.enqueue(step.value);
			} finally {
				reading = false;
			}
		},
		cancel: (reason) => {
			stalled = reading;
			return reader?.cancel(reason);
		},
	});
	return { body, stalled: () => stalled };
}

/** Reads the rest of a body of unknown length, up to `limit` bytes in all. */
export async function collected(
	held: readonly Uint8Array[],
	heldLength: number,
	reader: ReadableStreamDefaultReader<Uint8Array>,
	limit: number,
	idleMs: number,
) {
	const chunks = [...held];
	let length = heldLength;
	for (;;) {
		const step = await readWithin(reader, idleMs);
		if (step.done) break;
		length += step.value.length;
		if (length > limit) {
			await reader.cancel().catch(() => undefined);
			throw new MediaRefusal('too_large', { limit });
		}
		chunks.push(step.value);
	}
	return { chunks, length };
}
