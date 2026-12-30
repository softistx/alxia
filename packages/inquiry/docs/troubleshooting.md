# Troubleshooting

## `{ ok: false, code: 'invalid' }`

A field failed its schema. `issues` lists `{ field, code }` for each one, where
`code` is zod's issue code: `invalid_type` (missing), `too_small`, `too_big`,
`invalid_format` (not an email), `invalid_value` (not one of the allowed
values, such as `size`, `reason` or `language`; with `ctx.sizes`, `size` must be
one of the keys of `sizes.options`), `custom` (a control character
in a name). `field` is `kind` or `data` when the input itself was malformed.
Word them in the form; the captcha token is not spent, so the same challenge
can be submitted again.

## `{ ok: false, code: 'captcha' }`

`reason` is `@softistx/captcha`'s:

- `invalid`: `token` or `nonce` missing, malformed, or signed with another
  secret. Check the page sends both fields and that every process shares
  `captchaSecret`; a secret rotation invalidates challenges in flight.
- `expired`: the challenge is older than its time to live (ten minutes).
  Fetch a new one.
- `scope`: the challenge was issued for the other kind. Call
  `inquiryChallenge` with the kind the form submits.
- `work`: the nonce does not solve the challenge. A bot, or a client that
  solved another challenge.
- `replayed`: the token was already used. Fetch a fresh challenge after each
  submission, retries included. Behind several processes, use
  `@softistx/captcha-redis` rather than `memoryReplayStore`.

## `{ ok: false, code: 'rate-limited' }`

The address made more than `rateLimit.limit` (5) sends in `rateLimit.perMs`
(ten minutes). `retryAfterMs` is the wait. If every visitor is limited at once,
`address` is your proxy's, not the client's: read the forwarded address your
proxy sets and trust it only from the proxy.

## `{ ok: false, code: 'send-failed' }`

Either the operator mail failed, or Redis failed with `rateLimitFailure:
'closed'`. Set `onError` and read the `stage`: `'operator-mail'` is the mailer
(a bumail refusal, a bad key, a bad `to`), `'rate-limit'` is Redis. The visitor
can try again; the captcha was spent, so the page needs a new challenge.

## The honeypot swallowed a real submission

A browser extension or password manager filled the hidden `website` field.
Name it something no autofill matches, set `ctx.honeypot` to it, and hide it
with CSS and `tabindex="-1"` and `autocomplete="off"`, not `type="hidden"`.

## `TypeError: sizes.options needs at least one code`

`ctx.sizes.options` is empty. Give it at least one code, or leave `sizes` out to
keep the default five.

## `TypeError` about the secret

`@softistx/captcha` needs a secret of 16 bytes or more.

## The requester got no acknowledgment

Only one is sent per address per hour, and only after the operator mail
succeeded. `onError` receives `'ack-mail'` when its send failed (the claim is
released) or `'ack-claim'` when Redis failed.
