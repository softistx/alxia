import type { ReplayStore, Secret } from '@softistx/captcha';
import type { Address, Mailer } from '@softistx/mail';
import type { RedisClient } from 'bun';

/** How many sends one address may make, and over how long. */
export interface InquiryRateLimit {
	/** Sends allowed per window. Default `5`. */
	readonly limit?: number;
	/** The window, in milliseconds. Default ten minutes. */
	readonly perMs?: number;
}

/**
 * The demo form's sizes, when an organisation is not measured by its team:
 * students, beds, sites. The operator mail is written in French, so give the
 * wording in French.
 */
export interface InquirySizes {
	/** The operator mail's row label, in place of `Taille`. */
	readonly label: string;
	/**
	 * From code to wording. The codes are the only values `size` accepts; the
	 * wording is what the operator mail shows. Never empty.
	 */
	readonly options: Readonly<Record<string, string>>;
}

/**
 * Everything `handleInquiry` and `inquiryChallenge` need. Every port is passed
 * in: nothing here defaults a clock, a Redis or a mailer.
 */
export interface InquiryContext {
	/** Named in the operator's subject: `[Acme] Demande de démo`. */
	readonly appName: string;
	/** The operator inbox. */
	readonly to: Address;
	/** The sender; leave it out to let the mailer apply its own default. */
	readonly from?: Address;
	readonly mailer: Mailer;
	/** Rate limit and acknowledgment keys live here. */
	readonly redis: RedisClient;
	/**
	 * Prefixes every Redis key this package writes: the rate limit becomes
	 * `<prefix>:inquiry:<address>` and the acknowledgment
	 * `<prefix>:inquiry:ack:<id>`. Use it under an ACL user restricted to a key
	 * pattern such as `~my-app:*`. Default: no prefix (`inquiry:…`).
	 */
	readonly redisPrefix?: string;
	/** `redisReplayStore(redis)` from `@softistx/captcha-redis` for several processes. */
	readonly replayStore: ReplayStore;
	/** The captcha signing secret, 16 bytes or more. */
	readonly captchaSecret: Secret;
	/** The clock, in epoch milliseconds. */
	readonly now: () => number;
	/** The client's address, from the proxy-aware request. Never logged. */
	readonly address: string;
	readonly rateLimit?: InquiryRateLimit;
	/**
	 * What a failing Redis does to the rate limit. `'closed'` (default) refuses
	 * the send with `send-failed`; `'open'` lets it through unlimited.
	 */
	readonly rateLimitFailure?: 'open' | 'closed';
	/**
	 * The demo form's sizes. Default: `1-10`, `11-50`, `51-200`, `201-1000` and
	 * `1000+`, shown as their code under `Taille`.
	 */
	readonly sizes?: InquirySizes;
	/** The honeypot field's name. Default `website`. */
	readonly honeypot?: string;
	/** Captcha difficulty in leading zero bits, for `inquiryChallenge`. */
	readonly difficulty?: number;
	/** Called with an error that was swallowed (acknowledgment, Redis). Never given personal data. */
	readonly onError?: (stage: InquiryStage, error: unknown) => void;
}

export type InquiryStage =
	'rate-limit' | 'operator-mail' | 'ack-mail' | 'ack-claim';
