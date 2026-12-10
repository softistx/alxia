---
"@softistx/alxia-create": minor
---

The `product` template gets its public and sign-in pages: a landing page at `/` in a public frame (header with the logo and Sign in, a hero, three benefits, a footer; a signed-in visitor is sent to `/home`), placeholder `/terms` and `/privacy` pages, and a `/sign-in` page with the minimal auth frame and a split illustrated side from 768 px. Clavix is the only sign-in method: `/sign-in` redirects straight to it and only shows for a signed-out notice, a refusal with its reference or an expired session. The signed-in home moves to `/home`.

The root also wires what a generated product needs to draw: the Font Awesome Free icon sheets (copied by `bun run icons` before `dev` and `build`, served from the app's own origin) and material's theme provider with its nonce boot script, so the product wears `lavande` and follows the system's light or dark mode.
