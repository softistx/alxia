import { ClavixMachineError } from './errors';
import type { TokenSource } from './token';
import { retryAfterOf, type Transport } from './transport';

type Record_ = Record<string, unknown>;
export const isRecord = (value: unknown): value is Record_ =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

export type Call = (query: string, variables?: Record_) => Promise<Record_>;

/** The code of the first GraphQL error: its `extensions.code`. */
function codeOf(body: unknown): string | undefined {
	if (!isRecord(body) || !Array.isArray(body['errors'])) return undefined;
	const first: unknown = body['errors'][0];
	if (!isRecord(first) || !isRecord(first['extensions'])) return undefined;
	const code = first['extensions']['code'];
	return typeof code === 'string' ? code : undefined;
}

/**
 * One GraphQL call to the machine API: with the cached token, asked again
 * once when the API refuses it (a 401), the answer's `data` or a typed error.
 */
export function graphqlCall(options: {
	readonly url: string;
	readonly tokens: TokenSource;
	readonly transport: Transport;
}): Call {
	const { url, tokens, transport } = options;
	async function send(
		query: string,
		variables: Record_ | undefined,
		retry: boolean,
	) {
		const token = await tokens.get();
		const response = await transport.send(
			url,
			{
				method: 'POST',
				headers: {
					authorization: `${token.type} ${token.value}`,
					'content-type': 'application/json',
					accept: 'application/json',
				},
				body: JSON.stringify({ query, variables }),
			},
			token.value,
		);
		if (response.status === 401 && retry) {
			tokens.invalidate(token);
			return send(query, variables, false);
		}
		return response;
	}
	return async (query, variables) => {
		const response = await send(query, variables, true);
		const body: unknown = await response.json().catch(() => null);
		const code = codeOf(body);
		if (code !== undefined || !response.ok) {
			throw new ClavixMachineError(
				response.status >= 500 && code === undefined
					? 'unreachable'
					: 'refused',
				code ?? (response.status === 429 ? 'RATE_LIMITED' : undefined),
				response.status,
				retryAfterOf(response),
			);
		}
		if (!isRecord(body) || !isRecord(body['data'])) {
			throw new ClavixMachineError(
				'invalid_response',
				undefined,
				response.status,
			);
		}
		return body['data'];
	};
}
