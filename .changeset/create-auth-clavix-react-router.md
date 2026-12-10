---
"@softistx/alxia-create": minor
---

`--auth clavix` for the `react-router` template: users sign in with Clavix (PAR, DPoP and PKCE) from a sealed session cookie, "Sign in" goes straight to Clavix, sign-out returns to `/sign-in`, account pictures are relayed from the app's own origin, and its specs run against a fake issuer. The app fails closed when its environment is incomplete. The default output is unchanged.
