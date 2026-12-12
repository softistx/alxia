import { PayixError } from './errors';
import type {
	CreatePaymentIntentInput,
	PayixClient,
	PayixClientOptions,
	PayixPaymentIntent,
	PayixPaymentIntentDetail,
	PayixRefundResult,
	PayixRequestOptions,
	RefundPaymentInput,
} from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

/** A client of the Payix API for an app: every call carries a bearer from `tokenSource`. */
export function createPayixClient(options: PayixClientOptions): PayixClient {
	const base = options.baseUrl.replace(/\/+$/, '');
	const doFetch = options.fetch ?? fetch;

	async function call<T>(
		method: string,
		path: string,
		body?: unknown,
		idempotencyKey?: string,
	): Promise<T> {
		if (idempotencyKey !== undefined && idempotencyKey.trim() === '') {
			throw new PayixError(
				0,
				'invalid-input',
				'idempotencyKey must not be empty',
			);
		}
		const headers: Record<string, string> = {
			authorization: `Bearer ${await options.tokenSource()}`,
			accept: 'application/json',
		};
		if (body !== undefined) headers['content-type'] = 'application/json';
		if (idempotencyKey !== undefined)
			headers['idempotency-key'] = idempotencyKey;
		let response: Response;
		try {
			response = await doFetch(`${base}${path}`, {
				method,
				headers,
				...(body !== undefined ? { body: JSON.stringify(body) } : {}),
			});
		} catch {
			throw new PayixError(0, 'network', 'the Payix API could not be reached');
		}
		let parsed: unknown;
		try {
			parsed = await response.json();
		} catch {
			parsed = undefined;
		}
		if (!response.ok) {
			const error =
				isRecord(parsed) && isRecord(parsed['error'])
					? parsed['error']
					: undefined;
			const code =
				typeof error?.['code'] === 'string'
					? error['code']
					: 'unexpected-response';
			const message =
				typeof error?.['message'] === 'string'
					? error['message']
					: `Payix answered ${response.status}`;
			throw new PayixError(response.status, code, message);
		}
		if (!isRecord(parsed))
			throw new PayixError(
				response.status,
				'unexpected-response',
				'Payix answered with no JSON object',
			);
		return parsed as T;
	}

	return {
		createPaymentIntent: (
			input: CreatePaymentIntentInput,
			{ idempotencyKey }: PayixRequestOptions,
		) =>
			call<PayixPaymentIntent>(
				'POST',
				'/v1/payment-intents',
				{ currency: 'XAF', ...input },
				idempotencyKey,
			),
		getPaymentIntent: (id: string) =>
			call<PayixPaymentIntentDetail>(
				'GET',
				`/v1/payment-intents/${encodeURIComponent(id)}`,
			),
		refundPayment: (
			id: string,
			input: RefundPaymentInput,
			{ idempotencyKey }: PayixRequestOptions,
		) =>
			call<PayixRefundResult>(
				'POST',
				`/v1/payment-intents/${encodeURIComponent(id)}/refunds`,
				input,
				idempotencyKey,
			),
	};
}
