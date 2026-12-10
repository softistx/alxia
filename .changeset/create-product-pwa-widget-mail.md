---
"@softistx/alxia-create": minor
---

The `product` template is an installable app, with an optional feedback widget and a mailer. The UI gets alxia's service worker (the `shell` precache, static files only), a manifest in the visitor's language with the lavande colours, placeholder PNG icons to replace, an offline page and a floating `UpdateSnackbar` for new versions. The feedback widget is off unless `FEEDBACK_WIDGET_SRC` and `FEEDBACK_WIDGET_KEY` are both set: it loads in the signed-in shell only, its script carries the CSP nonce, and its origin joins `script-src` and `connect-src` only then. The API gets a `Mailer` port: bumail's Mail API when `BUMAIL_KEY_FILE` is set, else SMTP when `MAIL_URL` is set, else a console mailer in development, else a disabled mailer that refuses every send.
