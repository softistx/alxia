/** `mediaRoutes`: the routes that serve and accept the files of some kinds. */

import {
	type AnyReply,
	type BaseContext,
	definePlugin,
	type Empty,
	markFactory,
	type RoutePath,
} from '@softistx/alxia';
import { type MediaBucket, refusalOfFailure } from './bucket';
import { checkedPrefix, type MediaPlace, mediaPlace } from './key';
import type { MediaContext, MediaKind } from './kind';
import { serve } from './read';
import { type MediaRefusal, refusalReply } from './refusal';
import { type MediaUploaded, remove, upload } from './write';

/** What `mediaRoutes` takes beside the kinds. */
export interface MediaRoutesOptions<Requires extends object = Empty> {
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
	/**
	 * Folders every object of the request lives under, from the request
	 * (`tenants/<id>`): the bucket key is `<prefix>/<kind>/<key>[/<size>]`
	 * on writes, reads and deletes alike, so a request can only reach the
	 * objects of its own prefix. Called once per request, before the kind's
	 * `authorize*`; it may throw a `MediaRefusal` (a `forbidden` when the
	 * request has no tenant). `undefined` or `''` means no prefix. Segments
	 * are letters, digits and `. _ = -` joined by `/`, else a `TypeError`.
	 */
	readonly keyPrefix?: (
		ctx: MediaContext<Requires>,
		kind: string,
	) => string | undefined | Promise<string | undefined>;
	/**
	 * Shapes the body of a successful upload (default: `{ key, contentType,
	 * size }`). Called once the file and its renditions are stored; what it
	 * returns is the 200's JSON body. If it throws, what was stored is
	 * removed and the error is answered as any other.
	 */
	readonly uploaded?: (
		uploaded: MediaUploaded,
		ctx: MediaContext<Requires>,
	) => unknown;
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
 * - `PUT    <prefix>/<kind>`              the raw body in, `{ key, contentType, size }` out (or what `uploaded` makes of it);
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
	options: MediaRoutesOptions<Requires>,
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
	const context: RouteContext = {
		prefix,
		bucket: options.bucket,
		readTimeoutMs: options.readTimeoutMs ?? 10_000,
		writeTimeoutMs: options.writeTimeoutMs ?? 60_000,
		refusal: options.refusal,
		// The routes run on `MediaContext<object>`: `Requires` is only the app's typing of the hooks.
		keyPrefix: options.keyPrefix as RouteContext['keyPrefix'],
		uploaded: options.uploaded as RouteContext['uploaded'],
	};

	return definePlugin<Requires>()((app) => {
		const routes = app as unknown as Declaring;
		for (const kind of kinds) {
			declareKind(routes, kind as unknown as MediaKind<object>, context);
		}
		return app;
	});
}

markFactory(mediaRoutes, 'plugin');

/** What every route of every kind shares: data only. */
interface RouteContext {
	readonly prefix: string;
	readonly bucket: MediaBucket;
	readonly readTimeoutMs: number;
	readonly writeTimeoutMs: number;
	readonly refusal: MediaRoutesOptions['refusal'];
	readonly keyPrefix: MediaRoutesOptions<object>['keyPrefix'];
	readonly uploaded: MediaRoutesOptions<object>['uploaded'];
}

/** Where this request's objects of `kind` live. */
async function placeOf(
	context: RouteContext,
	kind: MediaKind<object>,
	ctx: MediaContext<object>,
): Promise<MediaPlace> {
	const prefix = await context.keyPrefix?.(ctx, kind.name);
	return mediaPlace(
		kind.name,
		checkedPrefix(prefix),
		kind.renditions?.keyExtension,
	);
}

/** A handler whose refusals are answered, not thrown. */
function guarded(
	context: RouteContext,
	kind: MediaKind<object>,
	run: (ctx: MediaContext<object>) => Promise<AnyReply>,
): Handler {
	return async (ctx) => {
		try {
			return await run(ctx);
		} catch (error) {
			const refusal = refusalOfFailure(error, kind as MediaKind<never>);
			if (refusal === undefined) throw error;
			return context.refusal?.(refusal, ctx) ?? refusalReply(ctx, refusal);
		}
	};
}

/** The routes of one kind. */
function declareKind(
	routes: Declaring,
	kind: MediaKind<object>,
	context: RouteContext,
): void {
	const { prefix, bucket, readTimeoutMs, writeTimeoutMs } = context;
	const base = `${prefix}/${kind.name}`;
	const read = (size: boolean) =>
		guarded(context, kind, async (ctx) =>
			serve(
				ctx,
				kind,
				bucket,
				{
					key: ctx.pathParams['key'],
					size: size ? ctx.pathParams['size'] : undefined,
				},
				readTimeoutMs,
				await placeOf(context, kind, ctx),
			),
		);
	routes.put(
		base,
		guarded(context, kind, async (ctx) => {
			const place = await placeOf(context, kind, ctx);
			const { uploaded } = context;
			const body = await upload(
				ctx,
				kind,
				{ bucket, timeoutMs: writeTimeoutMs, place },
				uploaded && ((result) => uploaded(result, ctx)),
			);
			return ctx.reply(200, body);
		}),
	);
	routes.get(`${base}/:key`, read(false));
	if (kind.sizes.length > 0) routes.get(`${base}/:key/:size`, read(true));
	if (kind.authorizeDelete !== undefined) {
		routes.delete(
			`${base}/:key`,
			guarded(context, kind, async (ctx) =>
				remove(ctx, kind, ctx.pathParams['key'], {
					bucket,
					timeoutMs: writeTimeoutMs,
					place: await placeOf(context, kind, ctx),
				}),
			),
		);
	}
}
