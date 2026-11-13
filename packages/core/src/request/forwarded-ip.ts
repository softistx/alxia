import type { TrustedProxies } from './trust';
import { proxyReader } from './trust-proxy';

/** A header only the proxy sets, and the value it must hold. */
export interface ForwardedIpSecret {
	/** The header's name: not `host`, `forwarded`, nor any `x-forwarded-*`. */
	readonly header: string;
	/**
	 * The secret, 16 characters or more. `undefined` or `''` (an unset
	 * environment variable) turns the check off: `trusted` alone decides.
	 */
	readonly value: string | undefined;
	/**
	 * Where the secret is demanded: a test of the request's URL (its path is
	 * normalised before routing). `false` reads the header as without a
	 * `secret`. Every request by default.
	 */
	readonly appliesTo?: (url: URL) => boolean;
}

export type { TrustedProxies } from './trust';

export interface ForwardedIpOptions {
	/** The header the proxy appends to: `x-forwarded-for` (the default), `forwarded` (RFC 7239), or another one that lists addresses. */
	readonly header?: string;
	/**
	 * The proxies in front of the app. A number is how many there are: the
	 * client is the entry that many places from the right. CIDR ranges or a
	 * function name the proxies by address: the header is read only from a
	 * connection of one, and the client is the first entry from the right
	 * that is not one.
	 */
	readonly trusted: TrustedProxies;
	/**
	 * Whether the address is its canonical text — IPv6 as RFC 5952 writes
	 * it, an IPv4-mapped address as IPv4, brackets and port dropped — from
	 * the header or the socket alike (the default, `true`), or as written
	 * (`false`). A `trusted` function is given the same.
	 */
	readonly canonical?: boolean;
	/**
	 * A shared secret the proxy sends in a header. With a `value`, the
	 * forwarded address is honoured only from a trusted connection whose
	 * header holds it (SHA-256 digests compared with `timingSafeEqual`);
	 * otherwise the answer is the socket's address.
	 */
	readonly secret?: ForwardedIpSecret;
}

/**
 * The `ip` option for an app behind proxies: the client's address from a
 * header the proxies append to, which only the entries they wrote can be
 * believed in. What stands left of those, what the client wrote, is never
 * read: `trusted: 1` takes the last entry, the one the single
 * proxy appended; `trusted: ['10.0.0.0/8']` the first entry from the right
 * that is not in the range. Without the header, from a connection no
 * trusted range holds, with fewer entries than hops, or when the entry
 * chosen is no address, the connection's address. `trustProxy`, the
 * `proxy` option, reads the same address, and the scheme and host the
 * client asked for besides.
 *
 * @example
 * alxia({ ip: forwardedIp({ trusted: 1 }) });
 * alxia({ ip: forwardedIp({ header: 'forwarded', trusted: ['10.0.0.0/8'] }) });
 * alxia({ ip: forwardedIp({ trusted: ['10.0.0.0/8'], secret: { header: 'x-proxy-secret', value: env.PROXY_SECRET } }) });
 */
export function forwardedIp(
	options: ForwardedIpOptions,
): (
	request: Request,
	server: Bun.Server<unknown> | undefined,
) => string | undefined {
	const base = {
		trusted: options.trusted,
		...(options.header === undefined ? {} : { header: options.header }),
		...(options.canonical === undefined
			? {}
			: { canonical: options.canonical }),
	};
	const plain = proxyReader(base, 'forwardedIp', false);
	const { secret } = options;
	if (secret === undefined || !secret.value) {
		return (request, server) => plain(request, server).ip;
	}
	const guarded = proxyReader(
		{ ...base, secret: { header: secret.header, value: secret.value } },
		'forwardedIp',
		false,
	);
	const { appliesTo } = secret;
	return (request, server) =>
		(appliesTo === undefined || appliesTo(new URL(request.url))
			? guarded
			: plain)(request, server).ip;
}
