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

/** What a stream does with each chunk before handing it on. */
export interface Tap {
	/** Awaited before the chunk goes on: a slow tap slows the body. */
	readonly tap: (chunk: Uint8Array) => Promise<void>;
	/**
	 * The idle deadline of each read of the client, since the reader of the
	 * stream then has to wait longer than that for the tap.
	 */
	readonly idleMs: number;
}

/**
 * The chunks already read, then the rest of the body, as one stream.
 * `stalled()` says whether it was cancelled while it waited on the client:
 * the bucket's idle deadline then fell on the client's side, not its own.
 * `refused()` is what a tapped stream failed with: its tap's error, or the
 * client's stall.
 */
export function resumed(
	chunks: readonly Uint8Array[],
	reader?: ReadableStreamDefaultReader<Uint8Array>,
	tapped?: Tap,
): {
	readonly body: ReadableStream<Uint8Array>;
	stalled(): boolean;
	refused(): { readonly error: unknown } | undefined;
} {
	let next = 0;
	let reading = false;
	let stalled = false;
	let refused: { readonly error: unknown } | undefined;
	const pass = async (
		chunk: Uint8Array,
		controller: ReadableStreamDefaultController<Uint8Array>,
	) => {
		try {
			await tapped?.tap(chunk);
		} catch (error) {
			refused = { error };
			throw error;
		}
		controller.enqueue(chunk);
	};
	const read = async (from: ReadableStreamDefaultReader<Uint8Array>) => {
		if (tapped === undefined) return from.read();
		try {
			return await readWithin(from, tapped.idleMs);
		} catch (error) {
			if (error instanceof MediaRefusal) refused = { error };
			throw error;
		}
	};
	const body = new ReadableStream<Uint8Array>({
		async pull(controller) {
			const held = chunks[next];
			if (held !== undefined) {
				next += 1;
				await pass(held, controller);
				return;
			}
			if (reader === undefined) {
				controller.close();
				return;
			}
			reading = true;
			let step: Awaited<ReturnType<typeof reader.read>>;
			try {
				step = await read(reader);
			} finally {
				reading = false;
			}
			if (step.done) controller.close();
			else await pass(step.value, controller);
		},
		cancel: (reason) => {
			stalled = reading;
			return reader?.cancel(reason);
		},
	});
	return { body, stalled: () => stalled, refused: () => refused };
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
