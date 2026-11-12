/** The allowed issuers of a Clavix deployment, and the tenant each one stands for. */
export interface IssuerRules {
	/** A lowercase DNS name without a dot at either end. */
	readonly domain: string | undefined;
	/** Issuer to tenant (`undefined` when the list gives none). */
	readonly listed: ReadonlyMap<string, string | undefined>;
}

const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

/** `domain` as a lowercase ASCII DNS name, or a `TypeError`. */
export function normaliseDomain(domain: string): string {
	const name = domain
		.trim()
		.toLowerCase()
		.replace(/^\./, '')
		.replace(/\.$/, '');
	const labels = name.split('.');
	if (
		labels.length < 2 ||
		name.length > 253 ||
		!labels.every((label) => LABEL.test(label) && !label.startsWith('xn--'))
	) {
		throw new TypeError(
			`clavix: domain must be an ASCII DNS name such as "clavix.example", got ${JSON.stringify(domain)}`,
		);
	}
	return name;
}

/** The listed issuers as a map; an issuer must be an `https` URL, or `http` on this machine. */
export function listIssuers(
	issuers: readonly string[] | Readonly<Record<string, string>>,
): Map<string, string | undefined> {
	const map = new Map<string, string | undefined>();
	const entries: [string, string | undefined][] = Array.isArray(issuers)
		? issuers.map((issuer) => [issuer, undefined])
		: Object.entries(issuers);
	for (const [issuer, tenant] of entries) {
		let url: URL;
		try {
			url = new URL(issuer);
		} catch {
			throw new TypeError(`clavix: issuer is not a URL: ${issuer}`);
		}
		if (
			url.protocol !== 'https:' &&
			!(url.protocol === 'http:' && LOCAL.has(url.hostname))
		) {
			throw new TypeError(`clavix: issuer must be an https URL: ${issuer}`);
		}
		if (tenant === '') {
			throw new TypeError(`clavix: the tenant of ${issuer} is empty`);
		}
		map.set(issuer, tenant);
	}
	return map;
}

/**
 * The slug of `https://<slug>.<domain>`, exactly: one DNS label in front of
 * the domain, lowercase ASCII (so no IDN, no `xn--` look-alike), and no port,
 * userinfo, path, query, fragment, trailing slash or trailing dot.
 */
function slugOf(issuer: string, domain: string): string | undefined {
	const prefix = 'https://';
	const suffix = `.${domain}`;
	if (!issuer.startsWith(prefix) || !issuer.endsWith(suffix)) return undefined;
	const label = issuer.slice(prefix.length, issuer.length - suffix.length);
	return LABEL.test(label) && !label.startsWith('xn--') ? label : undefined;
}

/**
 * Whether `issuer` is allowed, and for which tenant: a listed issuer (byte
 * for byte) first, then the domain pattern. `undefined` when refused.
 */
export function resolveIssuer(
	rules: IssuerRules,
	issuer: string,
): { readonly tenant: string | undefined } | undefined {
	if (rules.listed.has(issuer)) return { tenant: rules.listed.get(issuer) };
	if (rules.domain === undefined) return undefined;
	const slug = slugOf(issuer, rules.domain);
	return slug === undefined ? undefined : { tenant: slug };
}
