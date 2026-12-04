# Trusted Web Activity

An installed Android app can open the site full screen, without the browser's
address bar, as a Trusted Web Activity (TWA). Android only trusts the app after
it has read a Digital Asset Links statement at
`https://<your-origin>/.well-known/assetlinks.json` that names the app's
package and its signing certificates. `@softistx/alxia-react-router/twa` serves
that file from config, and generates the manifest Bubblewrap builds the app
from. The `alxia-react-router twa` command builds the signed Android app. It
sits beside the [installable app](pwa.md) setup: a TWA wraps the PWA's site.

The flow, end to end:

1. [Configure](#the-config-file) the app and its secret files.
2. [Build](#the-first-build) the signed bundle and read the key's fingerprint.
3. Put the fingerprint in [`assetLinks`](#digital-asset-links) and redeploy.
4. [Upload](#upload-to-google-play) the bundle to the Play Console.
5. [Add the Play App Signing fingerprint](#add-the-play-app-signing-fingerprint) and redeploy.

The server's side (`assetLinks`) imports `@softistx/alxia` only.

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

## Building the Android app

Bubblewrap (Google's tool, run with `bunx @bubblewrap/cli`) generates the
Android project and signs the app. The command wires it to the app: it writes
Bubblewrap's `twa-manifest.json` from the web manifest, runs it, and prints the
fingerprint of the signing key. The site must be deployed first: Bubblewrap
downloads the icons from it.

### The config file

`twa.config.json`, at the app's root. Paths are relative to the root.

```json
{
	"packageId": "com.example.app",
	"host": "app.example.com",
	"appVersionName": "1.0.0",
	"appVersionCode": 1,
	"directory": "android",
	"shortcuts": [
		{ "name": "New report", "shortName": "New", "url": "/reports/new", "icon": "/icons/new-96.png" }
	],
	"keystore": {
		"file": ".secrets/upload.keystore",
		"alias": "upload",
		"storePasswordFile": ".secrets/store.pass",
		"keyPasswordFile": ".secrets/key.pass"
	}
}
```

| key | what it is |
| --- | --- |
| `packageId` | the Android application id, as given to `assetLinks`. Fixed for good once on Google Play |
| `host` | the site's host, no scheme and no path |
| `manifest` | optional: a web app manifest JSON file, to build from instead of the site. Left out, the command fetches `https://<host>/manifest.webmanifest` (the site must be deployed); a non-200 answer or invalid JSON stops it. The manifest needs `name`, `theme_color`, `background_color` and `icons`: the error names the missing one |
| `appVersionName`, `appVersionCode` | the version users see, and the integer Google Play orders releases by: raise it for every upload |
| `directory` | where the Android project and the signed files go: `android` by default. It must be a folder inside the app's root, never the root or a path outside it, and not a non-empty folder Bubblewrap did not generate (no `manifest-checksum.txt`; the command's own `twa-manifest.json` is tolerated): Bubblewrap's `update` deletes `app/`, `gradle/`, `build.gradle`, `settings.gradle`, `gradle.properties`, `gradlew*` and `store_icon.png` there, and the command refuses before anything runs |
| `enableNotifications` | `true` to let the site show Android notifications; `false` by default |
| `themeColorDark` | the dark theme colour, `#rrggbb`. It also sets `navigationColorDark` and `navigationDividerColorDark`, the dark colour of Android's navigation bar. Left out, the web manifest's `user_preferences.color_scheme_dark.theme_color` is used when it has one; with neither, Bubblewrap's default applies and the bar keeps the light colour in dark mode. Chrome reads no dark colour from the web manifest for an installed PWA, so a TWA is the way to colour the bar |
| `shortcuts` | up to four launcher shortcuts: `name`, `shortName` (12 characters at most), `url`, `icon` (96 px or more), as site paths |
| `keystore` | the signing key: its file, its alias and the two password files |
| `keytool` | the `keytool` program: by default the JDK Bubblewrap downloaded (`jdkPath` of `~/.bubblewrap/config.json`, then `Contents/Home/bin/keytool` on macOS or `bin/keytool`), else the one on the PATH. A leading `~` is expanded. The command checks that `keytool -help` runs and exits 0 before running Bubblewrap |

The generator reads the manifest's name, short name, colours, start URL, scope,
display and the `512x512` icons (the `any` one, and the `maskable` one when
there is one). The navigation bar's divider (`navigationDividerColor`) is always the
navigation colour, so no line shows above the bar. To build the file yourself, `twaManifest(options)` from
`@softistx/alxia-react-router/twa` returns Bubblewrap's object and runs nothing:

```ts
import { twaManifest } from '@softistx/alxia-react-router/twa';
import { webAppManifest } from '@softistx/alxia-react-router/pwa';

const manifest = twaManifest({
	manifest: webAppManifest({
		name: 'Example App',
		description: 'An example.',
		lang: 'en',
		themeColor: '#6750a4',
		backgroundColor: '#fffbfe',
	}),
	packageId: 'com.example.app',
	host: 'app.example.com',
	appVersionName: '1.0.0',
	appVersionCode: 1,
	signingKey: { path: '/keys/upload.keystore', alias: 'upload' },
});
```

### The secret files

Create the keystore once, with `keytool` from a JDK. Keep it and its passwords
safe: a lost upload key means a request to Google to reset it.

```bash
mkdir -p .secrets
keytool -genkeypair -v -keystore .secrets/upload.keystore -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000
printf '%s' '<keystore password>' > .secrets/store.pass
printf '%s' '<key password>' > .secrets/key.pass
chmod 600 .secrets/*
```

The keystore and both password files must be owner only (for example `0600` or
`0400`: no access for the group or others); the command refuses to run
otherwise. The command itself never puts a password on a command line: it reads
them from the files and hands them to Bubblewrap in its environment
(`BUBBLEWRAP_KEYSTORE_PASSWORD`, `BUBBLEWRAP_KEY_PASSWORD`), and nothing prints
them.

Run it on a machine you trust: Bubblewrap passes the passwords to its signing
tools on their command line. Avoid quotes and spaces in the passwords.

### The first build

```bash
bunx alxia-react-router twa
```

In order, it reads the config, checks the three secret files, writes
`android/twa-manifest.json`, appends the [ignore entries](#git-ignore-entries),
runs `bunx @bubblewrap/cli update` (which generates the Android project) and
`build` (which signs), then prints the key's fingerprint:

```text
alxia-react-router twa: signed bundle (upload to Google Play): android/app-release-bundle.aab
alxia-react-router twa: signed APK (adb install -r): android/app-release-signed.apk
alxia-react-router twa: SHA-256 fingerprint of the signing key:
14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5
```

On its first run Bubblewrap offers to download a JDK and the Android SDK, so
run it from an interactive terminal. `--config <file>` reads another config;
`--no-gitignore` leaves `.gitignore` alone. Install the APK on a device with
`adb install -r android/app-release-signed.apk`: with the fingerprint in
`assetLinks`, it opens without a URL bar.

For the next release, raise `appVersionCode` (and `appVersionName`) and run it
again.

### Git ignore entries

The command appends these to the root `.gitignore`, once, under a header
(entries already there are kept). Add them yourself with `--no-gitignore`:

```text
android/.gradle/
android/build/
android/app/build/
android/local.properties
android/*.aab
android/*.apk
*.keystore
*.jks
.secrets/upload.keystore
.secrets/store.pass
.secrets/key.pass
```

The three secret entries are the paths of the config, when they are inside the
app. `android/` follows `directory`. The generated project's sources and
`twa-manifest.json` can be committed or regenerated. The command writes its `signingKey.path` relative to the
Android directory (Bubblewrap runs there), so the file holds no machine-specific
path.

## Upload to Google Play

1. In the Play Console, create the app with the same application id as `packageId`.
2. Under Release, Testing (internal testing is quickest), create a release and
   upload `android/app-release-bundle.aab`. Keep Play App Signing on, which is
   the default for a new app.
3. Google re-signs what users install with its own key: the **App signing key**.

## Add the Play App Signing fingerprint

Users install the app Google signed with the App signing key, so Android looks
for that key's fingerprint in the statement. The upload key's alone does not
verify the Play build, and the URL bar shows.

1. In the Play Console, open Setup, App signing, and copy the SHA-256
   certificate fingerprint of the App signing key.
2. List it beside the upload key's:

```ts
assetLinks({
	packageName: 'com.example.app',
	fingerprints: [
		'14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5', // upload key
		'AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89', // Play App Signing
	],
});
```

3. Redeploy the site, check `https://<host>/.well-known/assetlinks.json` in a
   browser, then reinstall the app from Google Play: Android verifies when the
   app is installed.

If the URL bar still shows, see [the URL bar shows in the TWA](../troubleshooting.md#the-url-bar-shows-in-the-twa-twa).
The command's own errors are in [Troubleshooting](../troubleshooting.md#alxia-react-router-twa-the-config-file--does-not-exist).
