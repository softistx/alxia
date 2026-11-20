import { SECRET_HEADER } from '../app/secret-header';
import type { TrustedProxies } from './trust';
import { proxyReader } from './trust-proxy';

export type { TrustedProxies } from './trust';

/** A header only the proxy sets, and the value it must hold. */
export interface ForwardedIpSecret {
	/** The header's name: not `host`, `forwarded`, any `x-forwarded-*` nor the `header` option. */
	readonly header: string;
	/**
	 * The secret, 16 characters or more, with no space at either end; a list
	 * accepts each value during a rotation. Required: an empty or unset
	 * value (an environment variable the platform did not set) throws when
	 * `forwardedIp` is declared, so the check can never be off by accident.
	 * To go without a secret, leave `secret` out.
	 */
	readonly value: string | readonly string[];
	/**
	 * Where the secret is demanded: a test of the request's URL. `false`
	 * reads the header as without a `secret`. Every request by default. The
	 * path is as the client wrote it after Bun's normalisation, neither
	 * percent-decoded nor case-folded: fail closed, demanding the secret
	 * everywhere but on a list of public paths, rather than listing the
	 * private ones.
	 */
	readonly appliesTo?: (url: URL) => boolean;
}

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
	 * A shared secret the proxy sends in a header: the forwarded address is
	 * honoured only from a trusted connection whose header holds it (SHA-256
	 * digests compared with `timingSafeEqual`); otherwise the answer is the
	 * socket's address. `@softistx/alxia-proxy` never forwards the header upstream, but
	 * only when `forwardedIp(...)` itself is the `ip` option: a wrapper
	 * (`(r, s) => forwardedIp(o)(r, s)`) loses the mark that tells it the name.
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
 * // no secret in development: leave the option out
 * forwardedIp({ trusted: 1, ...(env.PROXY_SECRET ? { secret: { header: 'x-proxy-secret', value: env.PROXY_SECRET } } : {}) });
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
	if (secret === undefined) {
		return (request, server) => plain(request, server).ip;
	}
	// Declared whole: a bad header or value throws here, never on a request.
	const guarded = proxyReader({ ...base, secret }, 'forwardedIp', false);
	const { appliesTo } = secret;
	const read: ((
		request: Request,
		server: Bun.Server<unknown> | undefined,
	) => string | undefined) & { [SECRET_HEADER]?: string } = (request, server) =>
		(appliesTo === undefined || appliesTo(new URL(request.url))
			? guarded
			: plain)(request, server).ip;
	// The pipeline reads the name so a proxy middleware strips the header.
	read[SECRET_HEADER] = secret.header.toLowerCase();
	return read;
}
