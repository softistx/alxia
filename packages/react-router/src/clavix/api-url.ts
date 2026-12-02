/** What sends a request: `fetch`'s shape. */
export type Send = (input: string, init?: RequestInit) => Promise<Response>;

/** The API's public address and the one this server reaches it at. */
export interface ApiUrls {
	/** What a DPoP proof's `htu` names, such as `https://api.example.com`: no query, no fragment. */
	readonly publicUrl: string;
	/** What this server calls instead, such as `http://api:3000`. Omit it when the API is reached at its public address. */
	readonly internalUrl?: string | undefined;
}

const trimmed = (value: string) => value.replace(/\/+$/, '');

/** Checks the two addresses once, at the factory: absolute `http(s)` URLs, no query or fragment. */
export function checkApiUrls(api: ApiUrls): {
	publicBase: string;
	internalBase: string;
} {
	const check = (name: string, value: string) => {
		let url: URL;
		try {
			url = new URL(value);
		} catch {
			throw new TypeError(
				`clavixRoutes(): api.${name} is not an absolute URL.`,
			);
		}
		if (!/^https?:$/.test(url.protocol) || url.search || url.hash) {
			throw new TypeError(
				`clavixRoutes(): api.${name} must be an http(s) URL with no query or fragment.`,
			);
		}
		return trimmed(value);
	};
	const publicBase = check('publicUrl', api.publicUrl);
	return {
		publicBase,
		internalBase:
			api.internalUrl === undefined
				? publicBase
				: check('internalUrl', api.internalUrl),
	};
}

const startsAt = (url: string, base: string) =>
	url === base || url.startsWith(`${base}/`) || url.startsWith(`${base}?`);

/**
 * A `fetch` that connects a call addressed to the API's public address to its
 * internal one: a proof is signed for the public URL (the one the API checks
 * `htu` against) while this server reaches the API at the internal one. Every
 * other URL (the issuer's endpoints) goes through `base` unchanged.
 */
export function rewritingFetch(
	base: Send,
	publicUrl: string,
	internalUrl: string,
): Send {
	const from = trimmed(publicUrl);
	const to = trimmed(internalUrl);
	if (from === to) return base;
	return (input, init) =>
		startsAt(input, from)
			? base(`${to}${input.slice(from.length)}`, init)
			: base(input, init);
}

/** The URL a proof names for a call made to the internal address: the public address in its place. */
export function publicUrlOf(
	url: string,
	internalUrl: string,
	publicUrl: string,
): string {
	const from = trimmed(internalUrl);
	return startsAt(url, from)
		? `${trimmed(publicUrl)}${url.slice(from.length)}`
		: url;
}

/** A call to an address that is neither the API's public nor its internal one: no DPoP-bound token goes there. */
export class ClavixOriginError extends Error {
	override readonly name = 'ClavixOriginError';
	constructor(origin: string) {
		super(
			`clavixRoutes(): refusing to sign a call to ${origin}: it is not api.publicUrl or api.internalUrl.`,
		);
	}
}

/**
 * Whether `url` is under one of the API's two addresses: the same origin
 * (scheme, host and port, parsed, so a lookalike host or a `user@host` trick
 * does not match), no credentials, and a path inside the address's own path.
 */
export function isApiUrl(
	url: string,
	urls: { readonly publicBase: string; readonly internalBase: string },
): boolean {
	let target: URL;
	try {
		target = new URL(url);
	} catch {
		return false;
	}
	if (target.username || target.password) return false;
	return [urls.publicBase, urls.internalBase].some((base) => {
		const root = new URL(base);
		const prefix = root.pathname.replace(/\/+$/, '');
		return (
			target.origin === root.origin &&
			(prefix === '' ||
				target.pathname === prefix ||
				target.pathname.startsWith(`${prefix}/`))
		);
	});
}

/** Throws {@link ClavixOriginError} unless `url` is under the API's addresses. */
export function assertApiUrl(
	url: string,
	urls: { readonly publicBase: string; readonly internalBase: string },
): void {
	if (isApiUrl(url, urls)) return;
	let origin = 'an invalid URL';
	try {
		origin = new URL(url).origin;
	} catch {}
	throw new ClavixOriginError(origin);
}
