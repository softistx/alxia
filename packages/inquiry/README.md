# @softistx/alxia-inquiry

The server side of a public "request a demo" and "contact us" form. One call
validates the submission, checks the honeypot and the captcha, limits the
address, mails your inbox and acknowledges the requester. **Nothing is
stored**: the mail is the record.

```sh
bun add @softistx/alxia-inquiry @softistx/captcha @softistx/mail @softistx/redis zod
```

It works with any mailer that implements `@softistx/mail`'s `Mailer`, such as
`@softistx/mail-bumail`'s `createBumailMailer`, and with any
`@softistx/captcha` replay store (`@softistx/captcha-redis` for several
processes).

## Quick start

```ts
// file: app/inquiry.server.ts
import { redisReplayStore } from '@softistx/captcha-redis';
import { handleInquiry, inquiryChallenge, inquiryDataOf, type InquiryContext } from '@softistx/alxia-inquiry';
import { createBumailMailer } from '@softistx/mail-bumail';
import { RedisClient } from 'bun';

const redis = new RedisClient(process.env['REDIS_URL']);
const mailer = createBumailMailer({ url: process.env['BUMAIL_URL']!, key: process.env['BUMAIL_KEY']! });
const replayStore = redisReplayStore(redis);

const context = (request: Request): InquiryContext => ({
	appName: 'Acme',
	to: 'hello@acme.example',
	mailer,
	redis,
	replayStore,
	captchaSecret: process.env['CAPTCHA_SECRET']!, // 16 bytes or more
	now: Date.now,
	address: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown',
});

// loader: a fresh challenge each time the form is shown
export const demoChallenge = (request: Request) => inquiryChallenge('demo', context(request));

// action: the form's fields, plus `token` and `nonce` from the captcha solver
export async function demoAction(request: Request) {
	const data = inquiryDataOf(await request.formData());
	return handleInquiry({ kind: 'demo', data }, context(request));
}
```

The page puts a hidden `website` input in the form (invisible to people,
filled by bots) and sends `token` and `nonce` from `@softistx/captcha/client`.

## The two kinds

| kind | fields |
| --- | --- |
| `demo` | `name`, `email`, `organisation`, `size` (`1-10`, `11-50`, `51-200`, `201-1000`, `1000+`, or [your own](#your-own-sizes)), `message` (optional, 5000 characters at most), `language` (`fr` or `en`) |
| `contact` | `name`, `email`, `reason` (`question`, `partnership`, `press`), `message` (required, 5000 characters at most), `language` |

The operator mail's subject is `[Acme] Demande de démo` or
`[Acme] Contact — Presse`, its `Reply-To` is the requester, and its fields are
HTML-escaped. The acknowledgment is in `language`, never carries the
requester's name and never repeats their message.

## Your own sizes

An organisation is not always measured by its team. Give the context `sizes`:
the codes of `options` become the only values `size` accepts, and the operator
mail shows your `label` and the code's wording. The mail is in French, so write
both in French.

```ts
// file: app/demo-sizes.server.ts
import { handleInquiry, type InquiryContext, type InquirySizes } from '@softistx/alxia-inquiry';

const sizes: InquirySizes = {
	label: 'Élèves',
	options: {
		'1-10': 'Moins de 100',
		'11-50': '100 à 299',
		'51-200': '300 à 799',
		'201-1000': '800 à 1999',
		'1000+': '2000 et plus',
	},
};

export const demo = (data: unknown, context: InquiryContext) =>
	handleInquiry({ kind: 'demo', data }, { ...context, sizes });
```

The codes are yours to choose. `@softistx/material`'s `InquiryForm` types its
`sizeOptions` values as the five default codes, so with that form keep those
codes and change their wording on both sides, as above. Without `sizes`, the
five codes apply and the row reads `Taille`. An empty `options` is a mistake in
your code: a demo submission throws a `TypeError`.

## The answer

```ts
type InquiryResult =
	| { ok: true }
	| { ok: false; code: 'invalid'; issues: { field: string; code: string }[] }
	| { ok: false; code: 'captcha'; reason: 'invalid' | 'expired' | 'scope' | 'work' | 'replayed' }
	| { ok: false; code: 'rate-limited'; retryAfterMs: number }
	| { ok: false; code: 'send-failed' };
```

A filled honeypot answers `{ ok: true }` and sends nothing. Word each code in
your UI; [troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/inquiry/docs/troubleshooting.md)
says what each one means.

## API

| export | |
| --- | --- |
| `handleInquiry(input, ctx)` | `Promise<InquiryResult>`; `input` is `{ kind, data }` |
| `inquiryChallenge(kind, ctx)` | the captcha challenge of the form, scoped to `kind` (`ctx.difficulty` overrides the default) |
| `inquiryDataOf(formData)` | the string fields of a `FormData`, as the `data` of an input |
| `InquiryContext` | the ports and options: `appName`, `to`, `from?`, `mailer`, `redis` (Bun's `RedisClient`), `redisPrefix?` (prefix of every Redis key, e.g. `app-ui` gives `app-ui:inquiry:<address>` and `app-ui:inquiry:ack:<id>`), `replayStore`, `captchaSecret`, `now`, `address`, `rateLimit?` (`{ limit = 5, perMs = 600000 }`), `rateLimitFailure?` (`'closed'` or `'open'`), `sizes?` (`{ label, options }`, see [Your own sizes](#your-own-sizes)), `honeypot?` (`'website'`), `difficulty?`, `onError?` |
| `demoSchema`, `contactSchema`, `DemoInquiry`, `ContactInquiry`, `InquiryKind`, `InquiryLanguage`, `INQUIRY_KINDS`, `MAX_MESSAGE_LENGTH` | the validated shapes |
| `InquiryInput`, `InquiryResult`, `InquiryIssue`, `InquiryRateLimit`, `InquirySizes`, `InquiryStage` | the other types |
| `DEFAULT_RATE_LIMIT`, `DEFAULT_RATE_WINDOW_MS`, `ACK_WINDOW_MS`, `DEFAULT_HONEYPOT` | the defaults |

## Documentation

- [Guide](https://github.com/softistx/alxia/blob/develop/packages/inquiry/docs/guide.md): the order of the checks, the ports, the rate limit and its failure mode, the acknowledgment, testing.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/inquiry/docs/troubleshooting.md): every refusal code.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/inquiry/docs/roadmap.md): what is coming, and what is not planned.
