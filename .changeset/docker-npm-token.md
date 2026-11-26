---
'@softistx/alxia-create': patch
---

The templates' `Dockerfile`s read an npm token from the BuildKit secret `npm_token` for the install, so private `@softistx` packages install in `docker build --secret id=npm_token,env=NPM_TOKEN`; the token is written for that step alone and is in no layer, and without the secret the install is anonymous.
