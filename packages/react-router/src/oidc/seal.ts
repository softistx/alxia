const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Bytes as unpadded base64url. */
export const toBase64Url = (bytes: Uint8Array): string => {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary)
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replaceAll('=', '');
};

const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> => {
	const padded = text.replaceAll('-', '+').replaceAll('_', '/');
	const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

/** `bytes` random bytes as base64url. */
export const randomToken = (bytes = 32): string =>
	toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));

/** Whether two strings are equal, comparing every byte whatever the first difference. */
export function sameText(a: string, b: string): boolean {
	const left = encoder.encode(a);
	const right = encoder.encode(b);
	let difference = left.length ^ right.length;
	for (let index = 0; index < Math.max(left.length, right.length); index++) {
		difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
	}
	return difference === 0;
}

/** The base64url S256 challenge of a PKCE verifier. */
export async function s256(verifier: string): Promise<string> {
	return toBase64Url(
		new Uint8Array(
			await crypto.subtle.digest('SHA-256', encoder.encode(verifier)),
		),
	);
}

/**
 * An AES-256-GCM sealer keyed from the session secret and a purpose, so a
 * challenge cookie cannot be replayed as a token cookie: the value is
 * encrypted (the tokens stay unreadable) and authenticated (nobody can forge
 * or edit it).
 */
export function sealer(secret: string, purpose: string) {
	const key = crypto.subtle
		.digest('SHA-256', encoder.encode(`alxia-oidc/${purpose}/${secret}`))
		.then((raw) =>
			crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [
				'encrypt',
				'decrypt',
			]),
		);
	const additionalData = encoder.encode(purpose);
	return {
		async seal(value: unknown): Promise<string> {
			const iv = crypto.getRandomValues(new Uint8Array(12));
			const data = new Uint8Array(
				await crypto.subtle.encrypt(
					{ name: 'AES-GCM', iv, additionalData },
					await key,
					encoder.encode(JSON.stringify(value)),
				),
			);
			const out = new Uint8Array(iv.length + data.length);
			out.set(iv);
			out.set(data, iv.length);
			return toBase64Url(out);
		},
		/** The value, or `null` when the text was not sealed with this secret and purpose. */
		async open(text: string): Promise<unknown> {
			try {
				const bytes = fromBase64Url(text);
				if (bytes.length < 29) return null;
				const plain = await crypto.subtle.decrypt(
					{ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData },
					await key,
					bytes.slice(12),
				);
				return JSON.parse(decoder.decode(plain));
			} catch {
				return null;
			}
		},
	};
}
