# Roadmap

What `@alxia/clavix` gives an app, and what is coming. This page is a
direction, not a commitment: the version something shipped in is the only
number on it.

## Now

Nothing in progress.

## Next

Nothing scheduled yet.

## Later

Nothing scheduled yet.

## Not planned

- **Step-up checks (`acr`, `auth_time`) in the API.** The identity provider
  decides how strongly a user signed in.

## Shipped

### 0.1.0

- **Verify Clavix access tokens in an API.** A multi-tenant issuer allow-list
  (a domain pattern and listed issuers, with the tenant of each), the RFC 9068
  profile, the principal as `user`, `requireScope`, and readiness with `warm`.
