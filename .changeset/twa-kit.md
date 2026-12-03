---
'@softistx/alxia-react-router': minor
---

Add the TWA kit: `twaManifest(options)` in `@softistx/alxia-react-router/twa` builds Bubblewrap's `twa-manifest.json` from the app's web manifest (pure, validated), and `bunx alxia-react-router twa` reads `twa.config.json`, writes the manifest, runs `bunx @bubblewrap/cli` to generate the Android project and build the signed `.aab` and APK, and prints the signing key's SHA-256 fingerprint for `assetLinks`. The keystore and both passwords come from files of mode 0600 and reach Bubblewrap through its environment, never argv. The command refuses a `directory` that is the root, outside it or holds an `app/` Bubblewrap did not generate, fetches the site's web manifest when the config names no file, and starts the JDK's `keytool` that Bubblewrap downloaded. It appends the Android project's and the secrets' `.gitignore` entries.
