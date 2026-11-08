import { isCrossSite } from '../errors/cross-site';
import type { MediaArgs, MediaKindLimit, MediaProxyOptions } from './options';
import { notFound, refuse } from './refusal';

const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SIZE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const prefixOf = (value: string | undefined, fallback: string): string =>
	(value ?? fallback).replace(/\/+$/, '');

export interface Target {
	readonly kind: string;
	readonly limit: MediaKindLimit;
	/** The path under the prefix, after the kind: empty, or `/<key>[/<size>]`. */
	readonly rest: string;
	readonly key: string | undefined;
}

/** The kind, key and size a path names, or `undefined` for a path that is not one of the media routes. */
function parse(
	request: Request,
	options: MediaProxyOptions<never>,
): Target | undefined {
	const prefix = prefixOf(options.prefix, '/media');
	const { pathname } = new URL(request.url);
	if (!pathname.startsWith(`${prefix}/`)) return undefined;
	const [kind, key, size, ...extra] = pathname
		.slice(prefix.length + 1)
		.split('/');
	if (kind === undefined || !Object.hasOwn(options.kinds, kind)) {
		return undefined;
	}
	const limit = options.kinds[kind] as MediaKindLimit;
	if (key === undefined) return { kind, limit, rest: '', key: undefined };
	if (extra.length > 0 || !KEY.test(key)) return undefined;
	if (size === undefined) return { kind, limit, rest: `/${key}`, key };
	if (!SIZE.test(size)) return undefined;
	return { kind, limit, rest: `/${key}/${size}`, key };
}

/** The method, the origin and the path checked: the target, or the refusal. */
export function checked(
	options: MediaProxyOptions<never>,
	args: MediaArgs,
	methods: readonly string[],
): Response | Target {
	const { request } = args;
	if (!methods.includes(request.method)) {
		return refuse(405, 'method_not_allowed', {}, { allow: methods.join(', ') });
	}
	const origin =
		typeof options.origin === 'function' ? options.origin() : options.origin;
	if (isCrossSite(request, origin)) return refuse(403, 'forbidden');
	return parse(request, options) ?? notFound();
}
