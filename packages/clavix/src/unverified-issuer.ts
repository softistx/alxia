const isObject = (value: unknown): value is Record<string, unknown> =>
	value !== null && typeof value === 'object' && !Array.isArray(value);

/** The `iss` of a token's payload, read WITHOUT verifying anything: it only picks whose keys to verify with. */
export function unverifiedIssuer(token: string): string | undefined {
	const parts = token.split('.');
	const payload = parts[1];
	if (parts.length !== 3 || payload === undefined) return undefined;
	if (!/^[A-Za-z0-9_-]+$/.test(payload)) return undefined;
	try {
		const claims: unknown = JSON.parse(
			new TextDecoder('utf-8', { fatal: true }).decode(
				Buffer.from(payload, 'base64url'),
			),
		);
		return isObject(claims) && typeof claims['iss'] === 'string'
			? claims['iss']
			: undefined;
	} catch {
		return undefined;
	}
}
