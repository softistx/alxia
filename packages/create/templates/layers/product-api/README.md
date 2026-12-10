# @my-product/api

The product's GraphQL API, on [alxia](https://github.com/softistx/alxia) and
[graxia](https://github.com/softistx/graxia). Clavix is its identity provider:
it verifies DPoP-bound access tokens, and `viewer` is the account that signed
in.

```sh
cp .env.example .env
bun dev                    # http://localhost:3000/graphql, GraphiQL in a browser
bun run generate           # src/generated/resolvers.ts, from schema.graphql
```

`schema.graphql` is the contract. The UI keeps a committed copy
(`apps/ui/schema.graphql`) it generates its documents from: after a change,
`bun run --cwd ../ui schema:sync`, and the root `bun run schema:check` fails
while the two differ.

`AUTH_MOCK=1` (development only) reads the signed-in user from the
`x-mock-user` header. The API refuses to start with it unless
`NODE_ENV` is `development` or `test`. See [`src/auth/mock.ts`](src/auth/mock.ts).

## Mail

`ctx.mail` is a `Mailer` from `@softistx/mail`, chosen once at start-up
(`src/mail/mailer.ts`):

1. `BUMAIL_KEY_FILE` set: bumail's Mail API (`@softistx/mail-bumail`), with
   `BUMAIL_URL` and `MAIL_FROM`. The `bumail_…` key is read from that file,
   which must be mode 600; the key is never logged or put in a variable.
2. else `MAIL_URL` set: SMTP (`@softistx/mail-smtp` over nodemailer), with
   `MAIL_FROM`.
3. else, with `NODE_ENV=development`: a console mailer that prints each mail.
4. else mail is off: every send is refused with the transport code
   `MAIL_DISABLED`, and the start-up warns.

Send from a resolver with `sendInBackground(ctx.mail, message)`: the request
does not wait for the transport, and a failure is logged as a shape (error
name and code), never a recipient or a link. Retries that survive a restart go
through a `@softistx/redis` queue instead.
