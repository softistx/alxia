/**
 * One upload's scan: each wait on the scanner bounded, a failure turned into
 * what the kind's `onUnavailable` says, and the session always closed.
 */

import type { MediaContext } from './kind';
import { MediaRefusal } from './refusal';
import { LONGEST_DELAY } from './scan-check';
import type {
	MediaScanOutcome,
	MediaScanSession,
	MediaScanSettings,
	MediaScanVerdict,
} from './scan-types';

type Settings = MediaScanSettings<MediaContext<object>>;

/** The upload a verdict is about. */
export interface Scanned {
	readonly key: string;
	readonly contentType: string;
	readonly size: number;
}

export interface UploadScan {
	/** Feeds a chunk. Throws the refusal when the scanner fails under `refuse`. */
	write(chunk: Uint8Array): Promise<void>;
	/**
	 * The verdict on all that was written: what `report` will say of an
	 * accepted upload. Throws the refusal of one that is not.
	 */
	verdict(upload: Scanned): Promise<MediaScanOutcome>;
	/** Gives the scan up, unless it already ended. */
	close(): void;
}

/** `work`, rejected if it has not settled in `ms`. */
async function within<T>(work: Promise<T>, ms: number): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<never>((_, reject) => {
		timer = setTimeout(
			() => reject(new Error(`media: no answer from the scanner in ${ms}ms`)),
			ms,
		);
	});
	try {
		return await Promise.race([work, late]);
	} finally {
		clearTimeout(timer);
	}
}

/** Whether `verdict` is one of the three a scanner may answer. */
function isVerdict(verdict: MediaScanVerdict): boolean {
	const status = (verdict as { status?: unknown } | undefined)?.status;
	return (
		status === 'clean' || status === 'infected' || status === 'unscannable'
	);
}

const abortQuietly = (session: MediaScanSession) => {
	try {
		session.abort();
	} catch {
		// Giving up a scan that already broke has nothing left to fail.
	}
};

/** Opens the scan of one upload. */
export async function openScan(
	ctx: MediaContext<object>,
	settings: Settings,
): Promise<UploadScan> {
	let session: MediaScanSession | undefined;
	/** Why there is no verdict to expect, once the scanner failed under `accept`. */
	let failed: { readonly error: unknown } | undefined;
	let closed = false;

	const close = () => {
		closed = true;
		if (session !== undefined) abortQuietly(session);
		session = undefined;
	};

	/** The scanner failed: refuses the upload, or goes on without a verdict. */
	async function unavailable(error: unknown): Promise<void> {
		// An upload its caller gave up is not the scanner's failure, and one
		// already closed has nothing left to decide.
		if (ctx.request.signal.aborted) {
			throw new MediaRefusal('interrupted', {}, { cause: error });
		}
		if (closed) throw error;
		close();
		const { onUnavailable, retryAfter } = settings;
		const fallback =
			typeof onUnavailable === 'function'
				? await onUnavailable(ctx)
				: onUnavailable;
		if (fallback === 'accept') {
			failed = { error };
			return;
		}
		if (fallback !== 'refuse') {
			throw new TypeError(
				"@softistx/alxia-media: scan.onUnavailable answers 'refuse' or 'accept'",
			);
		}
		throw new MediaRefusal('unavailable', { retryAfter }, { cause: error });
	}

	const opening = async () => {
		const opened = settings.scanner.open({
			signal: ctx.request.signal,
			// Each wait is bounded here: a scanner's own deadline on the whole
			// session would cut a slow upload that keeps moving.
			timeoutMs: LONGEST_DELAY,
		});
		try {
			session = await within(opened, settings.timeoutMs);
		} catch (error) {
			opened.then(abortQuietly, () => undefined);
			throw error;
		}
	};
	await opening().catch(unavailable);

	return {
		close,
		async write(chunk) {
			if (session === undefined) return;
			try {
				await within(session.write(chunk), settings.timeoutMs);
			} catch (error) {
				await unavailable(error);
			}
		},
		async verdict(upload) {
			let verdict: MediaScanVerdict | undefined;
			if (session !== undefined) {
				try {
					const answer = await within(session.end(), settings.timeoutMs);
					if (!isVerdict(answer)) {
						throw new Error('media: the scanner answered no verdict');
					}
					verdict = answer;
					session = undefined;
				} catch (error) {
					await unavailable(error);
				}
			}
			if (verdict === undefined) {
				return { ...upload, status: 'pending', error: failed?.error };
			}
			if (verdict.status === 'infected') {
				const { signature } = verdict;
				await settings.scanned?.(ctx, {
					...upload,
					status: 'infected',
					signature,
				});
				throw new MediaRefusal(
					'infected',
					{},
					{ cause: new Error(`media: infected with ${signature}`) },
				);
			}
			if (verdict.status === 'clean') return { ...upload, status: 'clean' };
			const { reason } = verdict;
			if (settings.onUnscannable === 'refuse') {
				throw new MediaRefusal('unscannable', { reason });
			}
			return { ...upload, status: 'unscannable', reason };
		},
	};
}
