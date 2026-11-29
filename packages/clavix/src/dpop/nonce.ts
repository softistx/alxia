/**
 * The server nonce of RFC 9449 section 8: `issue` makes the nonce a client
 * must put in its next proof, `accepts` tells whether a nonce is still valid.
 */
export interface DpopNonce {
	issue(): string | Promise<string>;
	accepts(nonce: string): boolean | Promise<boolean>;
	/**
	 * A fresh nonce for a client whose accepted `nonce` is near its end
	 * (RFC 9449 section 8.2), sent as `DPoP-Nonce` on the answer so the next
	 * proof does not meet a `use_dpop_nonce` refusal; `undefined` while it
	 * has time left.
	 */
	renew?(nonce: string): string | Promise<string | undefined> | undefined;
}

const encoder = new TextEncoder();

/** Constant-time equality of two strings. */
export function timingSafeEqual(a: string, b: string): boolean {
	const x = encoder.encode(a);
	const y = encoder.encode(b);
	if (x.length !== y.length) return false;
	let diff = 0;
	for (let i = 0; i < x.length; i++) {
		diff |= (x[i] as number) ^ (y[i] as number);
	}
	return diff === 0;
}

/**
 * A stateless nonce: a time stamp signed with a key derived from `secret`
 * (HMAC-SHA-256, with a label of its own, so the same secret may serve
 * elsewhere), valid for `ttlMs` (5 minutes by default). Every instance
 * sharing `secret` accepts the nonces of the others, with nothing stored.
 * The secret needs 16 characters.
 */
export function hmacDpopNonce(options: {
	readonly secret: string;
	readonly ttlMs?: number;
}): DpopNonce {
	const ttlMs = options.ttlMs ?? 300_000;
	if (!(Number.isFinite(ttlMs) && ttlMs > 0)) {
		throw new TypeError(
			'clavix: the dpop nonce ttlMs must be a finite number above 0',
		);
	}
	if (typeof options.secret !== 'string' || options.secret.length < 16) {
		throw new TypeError('clavix: the dpop nonce secret needs 16 characters');
	}
	const hmac = (raw: BufferSource) =>
		crypto.subtle.importKey(
			'raw',
			raw,
			{ name: 'HMAC', hash: 'SHA-256' },
			false,
			['sign'],
		);
	const key = (async () => {
		const master = await hmac(encoder.encode(options.secret));
		const derived = await crypto.subtle.sign(
			'HMAC',
			master,
			encoder.encode('@softistx/alxia-clavix dpop nonce v1'),
		);
		return hmac(derived);
	})();
	const mac = async (stamp: string) =>
		Buffer.from(
			await crypto.subtle.sign('HMAC', await key, encoder.encode(stamp)),
		).toString('base64url');
	const issue = async () => {
		const stamp = String(Date.now());
		return `${stamp}.${await mac(stamp)}`;
	};
	return {
		issue,
		async accepts(nonce) {
			const [stamp, signature, ...rest] = nonce.split('.');
			if (stamp === undefined || signature === undefined || rest.length > 0) {
				return false;
			}
			if (!/^\d{1,16}$/.test(stamp)) return false;
			const age = Date.now() - Number(stamp);
			if (age < -1000 || age > ttlMs) return false;
			return timingSafeEqual(signature, await mac(stamp));
		},
		async renew(nonce) {
			const age = Date.now() - Number(nonce.split('.')[0]);
			return age > ttlMs / 2 ? await issue() : undefined;
		},
	};
}
