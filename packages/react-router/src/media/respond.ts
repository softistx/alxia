import type {
	MediaHookResult,
	MediaProxyOptions,
	MediaRefusal,
	MediaSuccess,
} from './options';
import { ownRefusals, refuse } from './refusal';

/** The most an API error body the hooks read may hold. */
const MAX_BODY = 65_536;

const isJson = (headers: Headers): boolean =>
	/json/i.test(headers.get('content-type') ?? '');

/** The code a refusal body names: `error`, else a problem's or an `errors[0]`'s `code`. */
function codeOf(body: unknown): string | undefined {
	const text = (value: unknown, name: string): string | undefined => {
		if (typeof value !== 'object' || value === null) return undefined;
		const found = (value as { [key: string]: unknown })[name];
		return typeof found === 'string' ? found : undefined;
	};
	const errors = (body as { [key: string]: unknown } | null)?.['errors'];
	const first = Array.isArray(errors) ? (errors[0] as unknown) : undefined;
	return (
		text(body, 'error') ??
		text(body, 'code') ??
		text(first, 'code') ??
		text(first, 'error')
	);
}

/** What `readCapped` read of an answer's body, and how to give it back or drop it. */
interface Read {
	/** The parsed JSON; `undefined` when the body was not JSON, over the cap, or empty. */
	readonly body: unknown;
	/** The answer as it was: the bytes already read, then the rest of the stream. */
	readonly keep: () => Response;
	/** Releases the upstream body when a hook replaces the answer. */
	readonly cancel: () => Promise<void>;
}

/**
 * Reads a JSON body for a hook, never more than `MAX_BODY` bytes: the count
 * runs while streaming, so a chunked or compressed body (no usable
 * `Content-Length`) is capped too. Past the cap the hook gets no body and
 * `keep` re-emits what was read plus the rest.
 */
async function readCapped(response: Response): Promise<Read> {
	const source = response.body;
	const untouched: Read = {
		body: undefined,
		keep: () => response,
		cancel: async () => {
			await source?.cancel();
		},
	};
	const declared = Number(response.headers.get('content-length') ?? 0);
	if (source === null || !isJson(response.headers) || declared > MAX_BODY) {
		return untouched;
	}
	const reader = source.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		total += value.byteLength;
		if (total > MAX_BODY) {
			const rest = new ReadableStream<Uint8Array>({
				start(controller) {
					for (const chunk of chunks) controller.enqueue(chunk);
				},
				async pull(controller) {
					const next = await reader.read();
					if (next.done) controller.close();
					else controller.enqueue(next.value);
				},
				cancel: (reason) => reader.cancel(reason),
			});
			return {
				body: undefined,
				keep: () =>
					new Response(rest, {
						status: response.status,
						headers: response.headers,
					}),
				cancel: () => reader.cancel(),
			};
		}
	}
	const bytes = new Uint8Array(total);
	let at = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, at);
		at += chunk.byteLength;
	}
	let body: unknown;
	try {
		body = JSON.parse(new TextDecoder().decode(bytes));
	} catch {}
	return {
		body,
		keep: () =>
			new Response(bytes, {
				status: response.status,
				headers: response.headers,
			}),
		cancel: async () => {},
	};
}

function toResponse(
	result: Exclude<MediaHookResult, undefined | void>,
	statusOf: number,
	headers: Headers,
): Response {
	if (result instanceof Response) return result;
	let status = statusOf;
	const out = new Headers(headers);
	out.delete('content-length');
	// A 204 or 205 cannot carry a body (`new Response(body, { status: 204 })` throws): data is a 200.
	if (status === 204 || status === 205) status = 200;
	out.set('content-type', 'application/json');
	if (status >= 400) out.set('cache-control', 'no-store');
	return new Response(JSON.stringify(result), { status, headers: out });
}

/**
 * Runs `relay` and gives `onRefusal` (answers of 400 and above) and
 * `onSuccess` (a write's 2xx) their say. With neither option the answer is
 * returned untouched, its body still streaming.
 */
export async function respond(
	options: MediaProxyOptions<never>,
	request: Request,
	write: boolean,
	relay: () => Promise<Response>,
): Promise<Response> {
	const response = await relay();
	const refused = response.status >= 400;
	const hook = refused
		? options.onRefusal
		: write && response.status >= 200 && response.status < 300
			? options.onSuccess
			: undefined;
	if (hook === undefined) return response;
	let read: Read;
	try {
		read = await readCapped(response);
	} catch {
		return refuse(502, 'unavailable');
	}
	const common = {
		status: response.status,
		body: read.body,
		headers: response.headers,
	};
	let result: MediaHookResult;
	try {
		result = refused
			? await options.onRefusal?.(
					{
						...common,
						source: ownRefusals.has(response) ? 'proxy' : 'api',
						code: codeOf(read.body),
					} satisfies MediaRefusal,
					request,
				)
			: await options.onSuccess?.(common satisfies MediaSuccess, request);
	} catch {
		await read.cancel().catch(() => {});
		return refuse(500, 'proxy_misconfigured', {
			message: refused
				? "The proxy's onRefusal threw."
				: "The proxy's onSuccess threw.",
		});
	}
	if (result !== undefined && result !== null) {
		await read.cancel().catch(() => {});
		return toResponse(result, response.status, response.headers);
	}
	return read.keep();
}
