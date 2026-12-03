# Trusted Web Activity

An installed Android app can open the site full screen, without the browser's
address bar, as a Trusted Web Activity (TWA). Android only trusts the app after
it has read a Digital Asset Links statement at
`https://<your-origin>/.well-known/assetlinks.json` that names the app's
package and its signing certificates. `@softistx/alxia-react-router/twa` serves
that file from config. It imports `@softistx/alxia` only. It sits beside the
[installable app](pwa.md) setup: a TWA wraps the PWA's site.

## Digital Asset Links

```ts
import { createServer } from '@softistx/alxia-react-router';
import { ASSET_LINKS_PATH, assetLinks } from '@softistx/alxia-react-router/twa';

export default createServer({
	beforeAll: (app) =>
		app.use(
			ASSET_LINKS_PATH,
			assetLinks(
				process.env.ANDROID_PACKAGE
					? {
							packageName: process.env.ANDROID_PACKAGE,
							fingerprints: (process.env.ANDROID_CERT_SHA256 ?? '')
								.split(',')
								.map((s) => s.trim())
								.filter(Boolean),
						}
					: undefined,
			),
		),
});
```

Declare it in `beforeAll`, like `noCache` ([serving the worker's
script](pwa.md#serving-the-workers-script)): the client's files answer before
a middleware declared in `configure`.

| option | default | what it does |
| --- | --- | --- |
| `packageName` | none | the Android application id, e.g. `com.example.app` |
| `fingerprints` | none | the SHA-256 fingerprints of the signing certificates, at least one |
| `cacheControl` | `public, max-age=3600` | the answer's `Cache-Control` |

The answer is `application/json` with a cache header, for `GET` and `HEAD`:

```json
[
	{
		"relation": ["delegate_permission/common.handle_all_urls"],
		"target": {
			"namespace": "android_app",
			"package_name": "com.example.app",
			"sha256_cert_fingerprints": ["14:6D:E9:...:D7"]
		}
	}
]
```

### Which fingerprints

List every key that can sign the app Android installs: the upload key and,
when the app is on Google Play with Play App Signing, the App signing key
shown in the Play Console under Setup, App signing. Copy each one in the form
the Console and `keytool -list -v -keystore <file>` print it (the `SHA256:` line).

### Validation

`assetLinks(config)` checks the config when the server is made and throws an
`AssetLinksError` that names the faulty value:

- the package name is dot-separated segments (`com.example.app`);
- there is at least one fingerprint;
- each fingerprint is 32 bytes as colon-separated **uppercase** hex
  (`14:6D:...`), 95 characters. Lowercase, missing colons and a wrong length
  are refused, so a typo fails the deploy rather than the app's verification.

A repeated fingerprint is listed once. `assetLinksDocument(config)` builds the
document and `assetLinksResponse(config, method)` the `Response`, for an app
that serves the path its own way.

### No config, no route

`assetLinks(undefined)` serves nothing: the path answers 404. That lets one
build run in an environment with no Android app, such as a preview or a local
run, by passing the config from environment variables as above.
