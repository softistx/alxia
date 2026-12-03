import { defineMiddleware } from '@softistx/alxia';
import { FINGERPRINT_PATTERN, PACKAGE_NAME_PATTERN } from './patterns';

export { FINGERPRINT_PATTERN };

/** Where Android reads the Digital Asset Links statement. */
export const ASSET_LINKS_PATH = '/.well-known/assetlinks.json';

/** Thrown at config time by `assetLinksDocument` and `assetLinks`. */
export class AssetLinksError extends Error {
	override readonly name = 'AssetLinksError';
}

/** What `assetLinks` serves for the Android app. */
export interface AssetLinksConfig {
	/** The Android application id, e.g. `com.example.app`. */
	readonly packageName: string;
	/**
	 * The SHA-256 fingerprints of the signing certificates: the upload key and
	 * the Play App Signing key. Colon-separated uppercase hex, 32 bytes.
	 */
	readonly fingerprints: readonly string[];
	/**
	 * `Cache-Control` of the answer: `public, max-age=3600` by default (Android
	 * verifies once at install, and a changed key should not wait a day).
	 */
	readonly cacheControl?: string;
}

/** The document: one statement for the app's `delegate_permission/common.handle_all_urls`. */
export type AssetLinks = readonly [
	{
		readonly relation: readonly ['delegate_permission/common.handle_all_urls'];
		readonly target: {
			readonly namespace: 'android_app';
			readonly package_name: string;
			readonly sha256_cert_fingerprints: readonly string[];
		};
	},
];

const DEFAULT_CACHE = 'public, max-age=3600';

/** Validates the config and builds the document; throws `AssetLinksError`. */
export function assetLinksDocument(config: AssetLinksConfig): AssetLinks {
	if (!PACKAGE_NAME_PATTERN.test(config.packageName)) {
		throw new AssetLinksError(
			`Invalid Android package name "${config.packageName}": expected dot-separated segments such as com.example.app.`,
		);
	}
	if (config.fingerprints.length === 0) {
		throw new AssetLinksError(
			'assetLinks needs at least one SHA-256 certificate fingerprint.',
		);
	}
	for (const fingerprint of config.fingerprints) {
		if (!FINGERPRINT_PATTERN.test(fingerprint)) {
			throw new AssetLinksError(
				`Invalid SHA-256 fingerprint "${fingerprint}": expected 32 colon-separated uppercase hex bytes (AA:BB:...).`,
			);
		}
	}
	return [
		{
			relation: ['delegate_permission/common.handle_all_urls'],
			target: {
				namespace: 'android_app',
				package_name: config.packageName,
				sha256_cert_fingerprints: [...new Set(config.fingerprints)],
			},
		},
	];
}

/** The answer for a request to `ASSET_LINKS_PATH`: JSON, cacheable, `HEAD` without a body. */
export function assetLinksResponse(
	config: AssetLinksConfig,
	method = 'GET',
): Response {
	return respond(config, JSON.stringify(assetLinksDocument(config)), method);
}

function respond(
	config: AssetLinksConfig,
	body: string,
	method: string,
): Response {
	return new Response(method === 'HEAD' ? null : body, {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': config.cacheControl ?? DEFAULT_CACHE,
			'x-content-type-options': 'nosniff',
		},
	});
}

/**
 * For `use(ASSET_LINKS_PATH, assetLinks(config))` in `createServer({ beforeAll })`.
 * The config is validated here, when the server is made. With no config the
 * middleware passes the request on: nothing serves the path and it answers 404.
 */
export function assetLinks(config: AssetLinksConfig | undefined) {
	if (config === undefined) {
		return defineMiddleware(async (_ctx, next) => next());
	}
	// Built once, when the server is made (and validated by the same call).
	const body = JSON.stringify(assetLinksDocument(config));
	return defineMiddleware(async (ctx, next) => {
		const method = ctx.request.method;
		if (method !== 'GET' && method !== 'HEAD') return next();
		// `use(path)` also matches the paths under it: answer the one path only.
		if (new URL(ctx.request.url).pathname !== ASSET_LINKS_PATH) return next();
		return respond(config, body, method);
	});
}
