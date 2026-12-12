# Troubleshooting

## `PayixError` with `code: 'idempotency-conflict'` (409)

The key was already used with a different request. Derive the key from the
operation (the order id) and send the same request on a retry; use a new key
for a genuinely different request.

## `PayixError` with `code: 'invalid-input'` (400)

A field is refused: the message says which (amount, reference, returnUrl,
metadata, reason). `idempotencyKey must not be empty` comes from the client
before any request is sent (status 0).

## `PayixError` with `code: 'unauthorized'` or `'forbidden'` (401, 403)

The token is missing, expired, or not for a Payix app client; `forbidden` also
covers a revoked app client. Check the audience and scope of the machine token
and that your app client is active.

## `PayixError` with `code: 'invalid-transition'` or `'refund-exceeds-captured'` (409)

Only a succeeded payment can be refunded, and a refund cannot exceed what is
still refundable.

## `PayixError` with `code: 'network'` (status 0)

Payix could not be reached (DNS, TLS, connection). Retry the same call with the
same idempotency key.

## `PayixError` with `code: 'unexpected-response'`

The answer was not a Payix JSON refusal (a gateway error page, for example).
`status` is the HTTP status.

## `PayixWebhookError` with `reason: 'invalid-signature'`

The signature does not match. Check, in order: the secret is the whole `whsec_…`
string of the right app client; you pass the raw body, not parsed and
re-serialised JSON (a framework body parser is the usual cause); the headers are
the ones of the request.

## `PayixWebhookError` with `reason: 'stale-timestamp'`

The timestamp is more than `toleranceSeconds` (300) from your clock. Check the
server clock (NTP) before widening the tolerance.

## `PayixWebhookError` with `reason: 'malformed'`

A header is missing or has no `v1=` value, or the signed body is not a Payix
event. A proxy that strips the `Payix-*` headers is a common cause.
