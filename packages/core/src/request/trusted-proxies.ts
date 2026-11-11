import { cloudflareRanges } from './cloudflare-ranges';
import { parseCidr, parseIp } from './ip-address';

const who = 'parseTrustedProxies';

/** An entry written with a port (`10.0.0.1:8080`, `[::1]:80`): `parseIp` would read it, a proxy list names hosts. */
function hasPort(base: string): boolean {
	return (
		/^\[[^\]]*\]:\d{1,5}$/.test(base) ||
		/^\d+\.\d+\.\d+\.\d+:\d{1,5}$/.test(base)
	);
}

/**
 * What `parseCidr` computes: a range of effective length 0 matches every
 * address of its family, which is prefix 0, or prefix 96 on an IPv4-mapped
 * base (`::ffff:a.b.c.d/96` counts its prefix in IPv6 bits, so it keeps no
 * IPv4 bit), however the base is spelled.
 */
function trustsEverything(base: string, bits: string | undefined): boolean {
	if (bits === undefined) return false;
	const prefix = Number(bits);
	if (prefix === 0) return true;
	return prefix === 96 && parseIp(base)?.version === 4 && base.includes(':');
}

/**
 * Reads a trusted-proxies list as an env variable writes it, for
 * `trustProxy({ trusted })`: comma-separated, each entry trimmed, an IPv4 or
 * IPv6 address or CIDR range, or the keyword `cloudflare` (any case), which
 * stands for `cloudflareRanges` at its place. `undefined` and a blank string
 * give `[]`, no proxy. Throws on an empty entry (`a,,b`), on an entry that is
 * none of these, on an entry with a port or a space inside, and on a range that trusts every
 * address (`0.0.0.0/0`, `::/0`, `::ffff:0:0/96`), naming the entry. The result is a new array.
 *
 * @example
 * parseTrustedProxies('cloudflare, 172.16.0.0/12'); // [...cloudflareRanges, '172.16.0.0/12']
 */
export function parseTrustedProxies(raw: string | undefined): string[] {
	if (raw === undefined || raw.trim() === '') return [];
	const out: string[] = [];
	for (const [index, part] of raw.split(',').entries()) {
		const entry = part.trim();
		if (entry === '') throw new Error(`${who}: entry ${index + 1} is empty`);
		if (entry.toLowerCase() === 'cloudflare') {
			out.push(...cloudflareRanges);
			continue;
		}
		if (/\s/.test(entry))
			throw new Error(`${who}: "${entry}" contains a space`);
		const [base = '', bits] = entry.split('/');
		if (hasPort(base))
			throw new Error(
				`${who}: "${entry}" has a port: name the proxy's address or range alone`,
			);
		try {
			parseCidr(entry, who);
		} catch {
			throw new Error(
				`${who}: "${entry}" is not an IP address, a CIDR range or the keyword cloudflare`,
			);
		}
		if (trustsEverything(base, bits))
			throw new Error(`${who}: "${entry}" would trust every address`);
		out.push(entry);
	}
	return out;
}
