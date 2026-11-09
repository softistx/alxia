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

/** The parsed JSON body, with the text to send back when the hook keeps the default. */
async function read(
	response: Response,
): Promise<{ text: string | undefined; body: unknown }> {
	const length = Number(response.headers.get('content-length') ?? 0);
	if (
		!isJson(response.headers) ||
		response.body === null ||
		length > MAX_BODY
	) {
		return { text: undefined, body: undefined };
	}
	const text = await response.text();
	try {
		return { text, body: JSON.parse(text) as unknown };
	} catch {
		return { text, body: undefined };
	}
}

function toResponse(
	result: Exclude<MediaHookResult, undefined | void>,
	status: number,
	headers: Headers,
): Response {
	if (result instanceof Response) return result;
	const out = new Headers(headers);
	out.delete('content-length');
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
	try {
		const { text, body } = await read(response);
		const common = { status: response.status, body, headers: response.headers };
		const result = refused
			? await options.onRefusal?.(
					{
						...common,
						source: ownRefusals.has(response) ? 'proxy' : 'api',
						code: codeOf(body),
					} satisfies MediaRefusal,
					request,
				)
			: await options.onSuccess?.(common satisfies MediaSuccess, request);
		if (result !== undefined && result !== null) {
			return toResponse(result, response.status, response.headers);
		}
		// Kept: the text read above goes back as it was; an unread body is still the stream.
		return text === undefined
			? response
			: new Response(text, {
					status: response.status,
					headers: response.headers,
				});
	} catch {
		return refuse(500, 'proxy_misconfigured', {
			message: refused
				? "The proxy's onRefusal threw."
				: "The proxy's onSuccess threw.",
		});
	}
}
