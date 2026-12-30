import { createChallenge, type VerifyFailure, verify } from '@softistx/captcha';
import type { MailMessage } from '@softistx/mail';
import { bindRateLimit, defineRateLimit } from '@softistx/redis';
import type { InquiryContext } from './context';
import {
	type ContactInquiry,
	demoSchemaWith,
	INQUIRY_KINDS,
	type InquiryKind,
	type SizedDemoInquiry,
	schemas,
} from './schemas';
import { ackMail, contactBody, demoBody, REASON_LABEL } from './text';

export const DEFAULT_RATE_LIMIT = 5;
export const DEFAULT_RATE_WINDOW_MS = 10 * 60_000;
/** One acknowledgment per address per hour. */
export const ACK_WINDOW_MS = 60 * 60_000;
export const DEFAULT_HONEYPOT = 'website';

export interface InquiryIssue {
	/** The field's name, or `kind` / `data` when the input itself is malformed. */
	readonly field: string;
	/** Zod's issue code, for example `too_small` or `invalid_value`. */
	readonly code: string;
}

export type InquiryResult =
	| { readonly ok: true }
	| {
			readonly ok: false;
			readonly code: 'invalid';
			readonly issues: readonly InquiryIssue[];
	  }
	| {
			readonly ok: false;
			readonly code: 'captcha';
			readonly reason: VerifyFailure;
	  }
	| {
			readonly ok: false;
			readonly code: 'rate-limited';
			readonly retryAfterMs: number;
	  }
	| { readonly ok: false; readonly code: 'send-failed' };

/** What a page posts: the kind, and the form's fields plus `token` and `nonce`. */
export interface InquiryInput {
	readonly kind: string;
	readonly data: unknown;
}

const hex = async (value: string): Promise<string> => {
	const digest = await crypto.subtle.digest(
		'SHA-256',
		new TextEncoder().encode(value),
	);
	return Array.from(new Uint8Array(digest), (b) =>
		b.toString(16).padStart(2, '0'),
	).join('');
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

const isKind = (kind: string): kind is InquiryKind =>
	(INQUIRY_KINDS as readonly string[]).includes(kind);

/**
 * A challenge for the page's loader, scoped to the kind. Fetch a fresh one per
 * submission: it is single use.
 */
export function inquiryChallenge(
	kind: InquiryKind,
	ctx: Pick<InquiryContext, 'captchaSecret' | 'now' | 'difficulty'>,
) {
	return createChallenge({
		secret: ctx.captchaSecret,
		scope: kind,
		now: ctx.now(),
		...(ctx.difficulty === undefined ? {} : { difficulty: ctx.difficulty }),
	});
}

/** Turns a posted `FormData` into the `data` of an `InquiryInput`. */
export function inquiryDataOf(form: FormData): Record<string, unknown> {
	const data: Record<string, unknown> = {};
	for (const [key, value] of form.entries())
		if (typeof value === 'string') data[key] = value;
	return data;
}

/** The kind's schema, the demo one held to `ctx.sizes` when the app gives them. */
function schemaOf(kind: InquiryKind, ctx: InquiryContext) {
	return kind === 'demo' && ctx.sizes
		? demoSchemaWith(Object.keys(ctx.sizes.options))
		: schemas[kind];
}

/** Validates, checks the captcha and the rate limit, then mails the operator and the requester. */
export async function handleInquiry(
	input: InquiryInput,
	ctx: InquiryContext,
): Promise<InquiryResult> {
	if (!isKind(input.kind))
		return {
			ok: false,
			code: 'invalid',
			issues: [{ field: 'kind', code: 'invalid_value' }],
		};
	if (!isRecord(input.data))
		return {
			ok: false,
			code: 'invalid',
			issues: [{ field: 'data', code: 'invalid_type' }],
		};
	const data = input.data;

	// A bot filling the trap sees a success and nothing is sent.
	const trap = data[ctx.honeypot ?? DEFAULT_HONEYPOT];
	if (typeof trap === 'string' && trap.trim() !== '') return { ok: true };

	const parsed = schemaOf(input.kind, ctx).safeParse(data);
	if (!parsed.success) {
		return {
			ok: false,
			code: 'invalid',
			issues: parsed.error.issues.map((issue) => ({
				field: String(issue.path[0] ?? 'data'),
				code: issue.code,
			})),
		};
	}

	const token = data['token'];
	const captcha = await verify({
		secret: ctx.captchaSecret,
		token,
		nonce: data['nonce'],
		store: ctx.replayStore,
		scope: input.kind,
		now: ctx.now(),
	});
	if (!captcha.ok)
		return { ok: false, code: 'captcha', reason: captcha.reason };

	const limited = await checkRate(ctx);
	if (limited !== null) return limited;

	return send(input.kind, parsed.data, String(token), ctx);
}

/** A Redis key under the optional `ctx.redisPrefix`. */
function inquiryKey(ctx: InquiryContext, key: string): string {
	return ctx.redisPrefix ? `${ctx.redisPrefix}:${key}` : key;
}

async function checkRate(ctx: InquiryContext): Promise<InquiryResult | null> {
	const definition = defineRateLimit({
		name: inquiryKey(ctx, 'inquiry'),
		key: (p: { address: string }) => p.address,
		limit: ctx.rateLimit?.limit ?? DEFAULT_RATE_LIMIT,
		per: ctx.rateLimit?.perMs ?? DEFAULT_RATE_WINDOW_MS,
	});
	try {
		const result = await bindRateLimit(ctx.redis, definition).consume({
			address: ctx.address,
		});
		return result.allowed
			? null
			: { ok: false, code: 'rate-limited', retryAfterMs: result.retryAfter };
	} catch (error) {
		ctx.onError?.('rate-limit', error);
		return ctx.rateLimitFailure === 'open'
			? null
			: { ok: false, code: 'send-failed' };
	}
}

async function send(
	kind: InquiryKind,
	inquiry: SizedDemoInquiry | ContactInquiry,
	token: string,
	ctx: InquiryContext,
): Promise<InquiryResult> {
	const demo = kind === 'demo';
	const body = demo
		? demoBody(inquiry as SizedDemoInquiry, ctx.sizes)
		: contactBody(inquiry as ContactInquiry);
	const subject = demo
		? `[${ctx.appName}] Demande de démo`
		: `[${ctx.appName}] Contact — ${REASON_LABEL[(inquiry as ContactInquiry).reason]}`;
	const operator: MailMessage = {
		to: ctx.to,
		...(ctx.from ? { from: ctx.from } : {}),
		replyTo: { name: inquiry.name, address: inquiry.email },
		subject,
		text: body.text,
		html: body.html,
		// The captcha token is single use, so a retry of this submission carries the same key.
		idempotencyKey: `inquiry-${await hex(`${kind}:${token}`)}`,
		tags: { kind },
	};
	try {
		await ctx.mailer.send(operator);
	} catch (error) {
		ctx.onError?.('operator-mail', error);
		return { ok: false, code: 'send-failed' };
	}
	await acknowledge(inquiry, ctx);
	return { ok: true };
}

/** At most once per address per hour; a failure here never fails the submission. */
async function acknowledge(
	inquiry: SizedDemoInquiry | ContactInquiry,
	ctx: InquiryContext,
): Promise<void> {
	const id = await hex(inquiry.email);
	const key = inquiryKey(ctx, `inquiry:ack:${id}`);
	try {
		const claimed = await ctx.redis.send('SET', [
			key,
			'1',
			'NX',
			'PX',
			String(ACK_WINDOW_MS),
		]);
		if (claimed !== 'OK') return;
	} catch (error) {
		ctx.onError?.('ack-claim', error);
		return;
	}
	const mail = ackMail(ctx.appName, inquiry.language);
	try {
		await ctx.mailer.send({
			to: inquiry.email,
			...(ctx.from ? { from: ctx.from } : {}),
			...mail,
			idempotencyKey: `inquiry-ack-${id}-${Math.floor(ctx.now() / ACK_WINDOW_MS)}`,
			tags: { kind: 'ack' },
		});
	} catch (error) {
		ctx.onError?.('ack-mail', error);
		await ctx.redis.del(key).catch(() => undefined); // let a later submission try again
	}
}
