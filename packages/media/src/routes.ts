/** `mediaRoutes`: the routes that serve and accept the files of some kinds. */

import {
	type AnyReply,
	type BaseContext,
	definePlugin,
	type Empty,
	markFactory,
	type RoutePath,
} from '@alxia/core';
import { type MediaBucket, refusalOfFailure } from './bucket';
import type { MediaContext, MediaKind } from './kind';
import { serve } from './read';
import { type MediaRefusal, refusalReply } from './refusal';
import { remove, upload } from './write';

/** What `mediaRoutes` takes beside the kinds. */
export interface MediaRoutesOptions {
	/** The private bucket the files live in. */
	readonly bucket: MediaBucket;
	/** Where the routes are mounted: `/media` by default. */
	readonly prefix?: RoutePath;
	/** How long the bucket may take to start answering a read, in ms: 10 000 by default. */
	readonly readTimeoutMs?: number;
	/**
	 * The idle deadline of an upload, in ms: it starts over after each chunk,
	 * so a slow upload that keeps moving is never cut. 60 000 by default.
	 */
	readonly writeTimeoutMs?: number;
	/**
	 * Answers a refusal in the app's own format. Return `undefined` to leave
	 * it to the default (`{ error: code }`, or an RFC 9457 problem when the
	 * app is configured for them).
	 */
	readonly refusal?: (
		refusal: MediaRefusal,
		ctx: BaseContext,
	) => AnyReply | undefined;
}

type Handler = (ctx: MediaContext<object>) => unknown;
interface Declaring {
	get(path: string, handler: Handler): unknown;
	put(path: string, handler: Handler): unknown;
	delete(path: string, handler: Handler): unknown;
}

/**
 * The routes of some kinds, as a plugin:
 *
 * - `PUT    <prefix>/<kind>`              the raw body in, `{ key, contentType, size }` out;
 * - `GET    <prefix>/<kind>/<key>`        the file, with Range, ETag and 304;
 * - `GET    <prefix>/<kind>/<key>/<size>` a named rendition, for a kind that lists `sizes`;
 * - `DELETE <prefix>/<kind>/<key>`        for a kind that declares `authorizeDelete`.
 *
 * Mount it after the middlewares that authenticate: the kinds' callbacks read
 * what they add. Keys are returned, never URLs.
 *
 * ```ts
 * const app = alxia()
 *   .plugin(auth)
 *   .plugin(mediaRoutes([avatars], { bucket }));
 * ```
 */
export function mediaRoutes<Requires extends object = Empty>(
	kinds: readonly MediaKind<Requires>[],
	options: MediaRoutesOptions,
) {
	const prefix = (options.prefix ?? '/media').replace(/\/+$/, '');
	if (!prefix.startsWith('/')) {
		throw new TypeError(`mediaRoutes(): prefix ${prefix} must start with "/"`);
	}
	const names = new Set<string>();
	for (const kind of kinds) {
		if (names.has(kind.name)) {
			throw new TypeError(
				`mediaRoutes(): the kind ${kind.name} is given twice`,
			);
		}
		names.add(kind.name);
	}
	const { bucket } = options;
	const readTimeoutMs = options.readTimeoutMs ?? 10_000;
	const writeTimeoutMs = options.writeTimeoutMs ?? 60_000;

	/** A handler whose refusals are answered, not thrown. */
	const guarded =
		(
			kind: MediaKind<object>,
			run: (ctx: MediaContext<object>) => Promise<AnyReply>,
		): Handler =>
		async (ctx) => {
			try {
				return await run(ctx);
			} catch (error) {
				const refusal = refusalOfFailure(error, kind as MediaKind<never>);
				if (refusal === undefined) throw error;
				return options.refusal?.(refusal, ctx) ?? refusalReply(ctx, refusal);
			}
		};

	return definePlugin<Requires>()((app) => {
		const routes = app as unknown as Declaring;
		for (const declared of kinds) {
			const kind = declared as unknown as MediaKind<object>;
			const base = `${prefix}/${kind.name}`;
			routes.put(
				base,
				guarded(kind, async (ctx) =>
					ctx.reply(200, await upload(ctx, kind, bucket, writeTimeoutMs)),
				),
			);
			routes.get(
				`${base}/:key`,
				guarded(kind, (ctx) =>
					serve(
						ctx,
						kind,
						bucket,
						{ key: ctx.pathParams['key'], size: undefined },
						readTimeoutMs,
					),
				),
			);
			if (kind.sizes.length > 0) {
				routes.get(
					`${base}/:key/:size`,
					guarded(kind, (ctx) =>
						serve(
							ctx,
							kind,
							bucket,
							{ key: ctx.pathParams['key'], size: ctx.pathParams['size'] },
							readTimeoutMs,
						),
					),
				);
			}
			if (kind.authorizeDelete !== undefined) {
				routes.delete(
					`${base}/:key`,
					guarded(kind, (ctx) =>
						remove(ctx, kind, bucket, ctx.pathParams['key'], writeTimeoutMs),
					),
				);
			}
		}
		return app;
	});
}

markFactory(mediaRoutes, 'plugin');
