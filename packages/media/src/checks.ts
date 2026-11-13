/** The checks an upload passes before a byte of its body is read. */

import type { MediaContext, MediaKind } from './kind';
import { essenceOf } from './kind';
import { acceptsAny, isWellFormedType } from './kind-check';
import { MediaRefusal, refusalOfVerdict } from './refusal';

/**
 * The permission, throttle, type, declared length and quota checks, in that order,
 * before a byte of the body is read.
 */
export async function admitted(
	ctx: MediaContext<object>,
	kind: MediaKind<object>,
): Promise<{ type: string; declared: number | undefined }> {
	const denied = refusalOfVerdict(
		await kind.authorizeWrite(ctx),
		new MediaRefusal('forbidden'),
	);
	if (denied !== undefined) throw denied;
	if (kind.throttle !== undefined) {
		const decision = await kind.throttle(ctx);
		if (decision === false) throw new MediaRefusal('throttled');
		if (typeof decision === 'number') {
			throw new MediaRefusal('throttled', { retryAfter: decision });
		}
	}
	const { request } = ctx;
	const declaredType = essenceOf(request.headers.get('content-type') ?? '');
	const any = acceptsAny(kind.accept);
	const type =
		any && declaredType === '' ? 'application/octet-stream' : declaredType;
	if (any ? !isWellFormedType(type) : !kind.accept.includes(type)) {
		throw new MediaRefusal('unsupported_type', { accept: kind.accept });
	}
	const header = request.headers.get('content-length');
	let declared: number | undefined;
	if (header !== null) {
		if (!/^\d+$/.test(header.trim())) throw new MediaRefusal('size_mismatch');
		declared = Number(header.trim());
		if (declared === 0) throw new MediaRefusal('empty_body');
		if (declared > kind.maxBytes) {
			throw new MediaRefusal('too_large', { limit: kind.maxBytes });
		}
	}
	if (kind.quota !== undefined) {
		const over = refusalOfVerdict(
			await kind.quota(ctx, { declared, type }),
			new MediaRefusal('forbidden'),
		);
		if (over !== undefined) throw over;
	}
	return { type, declared };
}
