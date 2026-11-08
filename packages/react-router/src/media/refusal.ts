/**
 * The proxy's own refusals, in the shape `@alxia/media` answers with:
 * `{ "error": "<code>", ...extras }`, `limit` on a 413. The API's own
 * answers come back untouched; these are the ones the proxy gives before or
 * instead of the API's.
 */
export function refuse(
	status: number,
	code: string,
	extras: Readonly<Record<string, unknown>> = {},
	headers: HeadersInit = {},
): Response {
	return new Response(JSON.stringify({ error: code, ...extras }), {
		status,
		headers: {
			'content-type': 'application/json',
			'cache-control': 'no-store',
			'x-content-type-options': 'nosniff',
			...headers,
		},
	});
}

export const notFound = (): Response => refuse(404, 'not_found');
