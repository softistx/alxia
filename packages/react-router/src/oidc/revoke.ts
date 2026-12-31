import type { DpopKey } from './dpop';
import { OidcError } from './errors';
import type { DpopSigning, Fetcher } from './flow';
import { revokeRequest } from './flow';

/** What `revokeTokens` needs: the sealed session's tokens and, when bound, its DPoP key. */
interface Revocable {
	readonly accessToken: string;
	readonly refreshToken?: string | undefined;
	readonly dpop?: DpopKey | undefined;
}

/**
 * Revoke the refresh token, then the access token (RFC 7009). Each failure is passed to
 * `report`, none is thrown. `timeoutMs` bounds both calls together: past it, the pending
 * call is aborted and reported as `revoke-failed`, and the other is not attempted.
 * Resolves to `true` when every token was revoked.
 */
export async function revokeTokens(input: {
	readonly fetcher: Fetcher;
	readonly client: {
		readonly id: string;
		readonly secret?: string | undefined;
	};
	readonly endpoint: string;
	readonly stored: Revocable;
	readonly signing: (key: DpopKey | undefined) => DpopSigning | undefined;
	readonly timeoutMs: number;
	readonly report: (error: OidcError) => void;
}): Promise<boolean> {
	const { stored } = input;
	const signal = AbortSignal.timeout(input.timeoutMs);
	const timedOut = new Promise<never>((_, reject) => {
		signal.addEventListener(
			'abort',
			() =>
				reject(
					new OidcError(
						'revoke-failed',
						`The revocation endpoint did not answer within ${input.timeoutMs} ms.`,
					),
				),
			{ once: true },
		);
	});
	timedOut.catch(() => undefined);
	const tokens = [
		...(stored.refreshToken
			? ([[stored.refreshToken, 'refresh_token']] as const)
			: []),
		[stored.accessToken, 'access_token'] as const,
	];
	let revoked = true;
	for (const [token, hint] of tokens) {
		try {
			// The race also ends a fetcher that ignores the signal.
			await Promise.race([
				revokeRequest(
					input.fetcher,
					input.endpoint,
					input.client,
					{ token, token_type_hint: hint },
					input.signing(stored.dpop),
					signal,
				),
				timedOut,
			]);
		} catch (error) {
			input.report(
				error instanceof OidcError
					? error
					: new OidcError('revoke-failed', 'Revocation failed.', undefined, {
							cause: error,
						}),
			);
			revoked = false;
			if (signal.aborted) break;
		}
	}
	return revoked;
}
