/** The only currency Payix takes today. */
export type PayixCurrency = 'XAF';

export type PayixIntentStatus =
	| 'requires_payment'
	| 'processing'
	| 'succeeded'
	| 'failed'
	| 'canceled'
	| 'expired';
export type PayixOperator = 'mtn_momo' | 'orange_money';
export type PayixRefundStatus = 'pending' | 'succeeded' | 'failed' | 'manual';

export interface CreatePaymentIntentInput {
	/** Whole francs (minor units of XAF), at least 1. */
	readonly amount: number;
	/** Default `XAF`. */
	readonly currency?: PayixCurrency;
	/** Your own reference for the payment (1 to 128 characters). */
	readonly reference: string;
	/** Shown to the payer (up to 500 characters). */
	readonly description?: string;
	/** Where the payer goes back to: absolute https URL (http only for localhost). */
	readonly returnUrl?: string;
	/** Up to 20 string entries, keys of 1 to 40 characters, values up to 500. */
	readonly metadata?: Readonly<Record<string, string>>;
}

export interface PayixPaymentIntent {
	readonly id: string;
	readonly organisationId: string;
	readonly appClientId: string;
	readonly amount: number;
	readonly currency: PayixCurrency;
	readonly reference: string;
	readonly description: string | null;
	readonly returnUrl: string | null;
	readonly metadata: Readonly<Record<string, string>>;
	readonly status: PayixIntentStatus;
	readonly operator: PayixOperator | null;
	/** The payer's number, masked. */
	readonly payerPhoneMasked: string | null;
	/** ISO 8601. */
	readonly createdAt: string;
	readonly updatedAt: string;
	readonly expiresAt: string;
	/** The hosted checkout page: send the payer there. */
	readonly checkoutUrl: string;
}

export interface PayixRefund {
	readonly id: string;
	readonly intentId: string;
	readonly amount: number;
	readonly currency: PayixCurrency;
	readonly reason: string | null;
	readonly status: PayixRefundStatus;
	readonly createdAt: string;
	readonly updatedAt: string;
}

export interface PayixAttempt {
	readonly id: string;
	readonly operator: PayixOperator;
	readonly status: 'pending' | 'succeeded' | 'failed';
	readonly createdAt: string;
}

export interface PayixProof {
	readonly operator: PayixOperator;
	readonly operatorTransactionId: string;
	readonly amount: number;
	readonly currency: PayixCurrency;
	readonly paidAt: string;
}

export interface PayixPaymentIntentDetail {
	readonly intent: PayixPaymentIntent;
	readonly attempts: readonly PayixAttempt[];
	readonly refunds: readonly PayixRefund[];
	/** Set once the intent succeeded. */
	readonly proof: PayixProof | null;
}

export interface RefundPaymentInput {
	/** Whole francs; left out, the whole refundable amount. */
	readonly amount?: number;
	readonly reason: string;
}

export interface PayixRefundResult {
	readonly refund: PayixRefund;
	/** `manual-refund-required` when the operator cannot refund and the money goes back by hand. */
	readonly note: string | null;
}

export interface PayixRequestOptions {
	/** One key per logical operation: a retry with the same key and request replays the first answer. */
	readonly idempotencyKey: string;
}

export interface PayixClientOptions {
	/** The Payix API origin, e.g. `https://pay.example.com` (no path). */
	readonly baseUrl: string;
	/** Returns a bearer access token for each call (e.g. a cached machine token). */
	readonly tokenSource: () => string | Promise<string>;
	/** `fetch`, for a spec or a proxy (default the global one). */
	readonly fetch?: typeof fetch;
}

export interface PayixClient {
	/** Creates a payment intent (201), or replays the first answer for the same key and request (200). */
	createPaymentIntent(
		input: CreatePaymentIntentInput,
		options: PayixRequestOptions,
	): Promise<PayixPaymentIntent>;
	getPaymentIntent(id: string): Promise<PayixPaymentIntentDetail>;
	refundPayment(
		id: string,
		input: RefundPaymentInput,
		options: PayixRequestOptions,
	): Promise<PayixRefundResult>;
}

/** The event types Payix sends. */
export type PayixEventType =
	| 'payment_intent.created'
	| 'payment_intent.processing'
	| 'payment_intent.succeeded'
	| 'payment_intent.failed'
	| 'payment_intent.expired'
	| 'payment_attempt.failed'
	| 'refund.created'
	| 'refund.succeeded'
	| 'refund.failed';

export interface PayixEvent {
	/** The event id: deduplicate on it (delivery is at least once). */
	readonly id: string;
	readonly type: PayixEventType;
	/** ISO 8601. */
	readonly created: string;
	/** The event's payload (`intent`, `refund`, …); a phone number never appears in full. */
	readonly data: Readonly<Record<string, unknown>>;
}
