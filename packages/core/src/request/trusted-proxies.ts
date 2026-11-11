import { cloudflareRanges } from './cloudflare-ranges';
import { parseCidr } from './ip-address';

const who = 'parseTrustedProxies';

/** A range of prefix 0, or the whole IPv4-mapped block (`::ffff:0:0/96`), trusts every address of a family. */
function trustsEverything(entry: string): boolean {
	const [base = '', bits] = entry.split('/');
	if (bits === undefined) return false;
	const prefix = Number(bits);
	return (
		prefix === 0 || (prefix === 96 && /^::ffff:(0:0|0\.0\.0\.0)$/i.test(base))
	);
}

/**
 * Reads a trusted-proxies list as an env variable writes it, for
 * `trustProxy({ trusted })`: comma-separated, each entry trimmed, an IPv4 or
 * IPv6 address or CIDR range, or the keyword `cloudflare` (any case), which
 * stands for `cloudflareRanges` at its place. `undefined` and a blank string
 * give `[]`, no proxy. Throws on an empty entry (`a,,b`), on an entry that is
 * none of these, and on a range that trusts every address (`0.0.0.0/0`,
 * `::/0`), naming the entry. The result is a new array.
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
		try {
			parseCidr(entry, who);
		} catch {
			throw new Error(
				`${who}: "${entry}" is not an IP address, a CIDR range or the keyword cloudflare`,
			);
		}
		if (trustsEverything(entry))
			throw new Error(`${who}: "${entry}" would trust every address`);
		out.push(entry);
	}
	return out;
}
