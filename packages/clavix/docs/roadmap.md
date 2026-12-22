# Roadmap

What `@softistx/alxia-clavix` gives an app, and what is coming. This page is a
direction, not a commitment: the version something shipped in is the only
number on it.

## Now

- **Moving to the `@softistx` scope.** The package is now `@softistx/alxia-clavix` (it was `@alxia/clavix`). Same code and API; replace the dependency and the imports ([migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md)). The old name is deprecated.

## Next

Nothing scheduled yet.

## Later

- **Reserved labels.** Keep names such as `www`, `status` or `docs` from being
  accepted as a tenant under `domain`.

## Not planned

- **Step-up checks (`acr`, `auth_time`) in the API.** The identity provider
  decides how strongly a user signed in.

## Shipped

### Unreleased

- **DPoP can be required.** `clavixResource({ requireDpop: true })` refuses a token with no DPoP binding (401 `dpop_binding_required`, a `DPoP` challenge) before `viewerOf`, on streams too. Off by default.

- **Webhook receiver follow-ups.** With `order`, a status event without a valid `timestamp` is a 400; `secretFile` is read on the first request (a 503 with `retry-after` while it is absent, a 500 when it is unsafe or malformed) so the app starts without it; a handled `user.deleted` is terminal in the `StatusOrderStore` (`DELETED_AT`), so a late `user.enabled` cannot re-activate an erased user; and the optional `unlinked(event)` hook handles a deletion of a linked-only identity while `resolve` stays a pure lookup.

- **Clavix webhooks and machine users.** `@softistx/alxia-clavix/webhooks` receives user events as Standard Webhooks (signature with one or two secrets, repeats dropped behind an owned-lease `DedupeStore`, stale status events skipped behind an optional `StatusOrderStore`, a linked identity skipped; the shared Redis stores are in `@softistx/alxia-redis`), and `@softistx/alxia-clavix/machine` (with `tokenSource`, the cached, optionally DPoP-bound `client_credentials` token for any audience and scope) calls the machine users API with `client_credentials` and DPoP (`inviteUser`, `createUser`, `importUsers`, `ensureUserByEmail`, `user`, `disableUser`, `enableUser`, `deleteUser`, built `fromEnv`). An app drops its own receiver and client.

- **An API on Clavix in a few lines.** `clavixResource({ viewerOf })` gives the verifier, the DPoP replay store, a `viewer` middleware (401, 403 and 503 told apart) and a stream viewer, and `clavixEnv()` from `@softistx/alxia-clavix/env` reads the `CLAVIX_*` variables eagerly, refusing each wrong one by name. The app writes only `viewerOf`.

- **DPoP proofs checked.** `clavix({ dpop })` accepts the `DPoP` scheme and verifies each proof
  (`typ`, ES256 or EdDSA, `htm`, `htu` from the public origin, fresh `iat`, single-use `jti`, `ath`,
  key thumbprint equal to `cnf.jkt`), with an optional `DPoP-Nonce` and `WWW-Authenticate: DPoP`
  answers. A token with `cnf.jkt` sent as `Bearer` is now refused (behaviour change: bound-token clients move to the `DPoP` scheme). Known limit: [a proxy that strips a path prefix](https://github.com/softistx/alxia/issues/993).

### 0.1.0

- **Verify Clavix access tokens in an API.** A multi-tenant issuer allow-list
  (a domain pattern and listed issuers, with the tenant of each), the RFC 9068
  profile, the principal as `user`, `requireScope`, and readiness with `warm`.
