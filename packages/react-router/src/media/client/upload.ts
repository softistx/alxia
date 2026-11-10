import { MediaUploadError, parseRetryAfter, reasonOf } from './error';

/** What the API stored, as `PUT /media/<kind>` answers it. */
export type MediaUploadResult = {
	key: string;
	contentType: string;
	size: number;
};

export type UploadMediaOptions = {
	/** Called with 0 to 100 as the body goes up, and with 100 once stored. */
	onProgress?: (percent: number) => void;
	/** Aborts the request; the promise rejects with reason `aborted`. */
	signal?: AbortSignal;
	/** Where the media route is mounted on the app, `/media` by default. */
	basePath?: string;
	/** Milliseconds the whole request may take; past it, reason `timeout`. None by default. */
	timeoutMs?: number;
	/** Extra request headers, such as one the route's `requireHeaders` demands. */
	headers?: Record<string, string>;
	/**
	 * Query parameters added to the URL (`{ fx: 0.4 }` gives `?fx=0.4`), for a
	 * route that reads them (see `forwardQuery`). `undefined` and `null` values
	 * are left out.
	 */
	query?: Record<string, string | number | boolean | null | undefined>;
};

const isResult = (value: unknown): value is MediaUploadResult =>
	typeof value === 'object' &&
	value !== null &&
	typeof (value as MediaUploadResult).key === 'string' &&
	(value as MediaUploadResult).key !== '' &&
	typeof (value as MediaUploadResult).contentType === 'string' &&
	typeof (value as MediaUploadResult).size === 'number';

function bodyOf(text: string): Record<string, unknown> | undefined {
	try {
		const body: unknown = JSON.parse(text);
		return typeof body === 'object' && body !== null && !Array.isArray(body)
			? (body as Record<string, unknown>)
			: undefined;
	} catch {
		return undefined;
	}
}

function queryOf(query: UploadMediaOptions['query']): string {
	const params = new URLSearchParams();
	for (const [name, value] of Object.entries(query ?? {})) {
		if (value !== undefined && value !== null) params.set(name, String(value));
	}
	const text = params.toString();
	return text ? `?${text}` : '';
}

/**
 * Uploads `file` to the app's media route with `PUT <basePath>/<kind>`, on
 * `XMLHttpRequest` since `fetch` cannot report upload progress. Resolves with
 * the stored file's `{ key, contentType, size }`; rejects with a
 * `MediaUploadError`.
 */
export function uploadMedia(
	kind: string,
	file: Blob,
	options: UploadMediaOptions = {},
): Promise<MediaUploadResult> {
	const {
		onProgress,
		signal,
		basePath = '/media',
		headers,
		timeoutMs,
		query,
	} = options;
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(new MediaUploadError('aborted', 0));
			return;
		}
		const xhr = new XMLHttpRequest();
		const onAbort = () => xhr.abort();
		const done = () => signal?.removeEventListener('abort', onAbort);
		const fail = (error: MediaUploadError) => {
			done();
			reject(error);
		};

		xhr.open(
			'PUT',
			`${basePath.replace(/\/+$/, '')}/${encodeURIComponent(kind)}${queryOf(query)}`,
		);
		xhr.setRequestHeader(
			'content-type',
			file.type || 'application/octet-stream',
		);
		if (timeoutMs) xhr.timeout = timeoutMs;
		for (const [name, value] of Object.entries(headers ?? {})) {
			xhr.setRequestHeader(name, value);
		}
		xhr.responseType = 'text';

		xhr.upload.onprogress = (event) => {
			if (event.lengthComputable && event.total > 0) {
				onProgress?.(
					Math.min(100, Math.floor((event.loaded / event.total) * 100)),
				);
			}
		};
		xhr.onerror = () => fail(new MediaUploadError('network', 0));
		xhr.ontimeout = () => fail(new MediaUploadError('timeout', 0));
		xhr.onabort = () => fail(new MediaUploadError('aborted', 0));
		xhr.onload = () => {
			const text = xhr.responseText;
			if (xhr.status < 200 || xhr.status >= 300) {
				const refusal = bodyOf(text);
				const { error: code } = refusal ?? {};
				fail(
					new MediaUploadError(
						reasonOf(xhr.status),
						xhr.status,
						typeof code === 'string' ? code : undefined,
						parseRetryAfter(xhr.getResponseHeader('retry-after')),
						refusal,
					),
				);
				return;
			}
			let body: unknown;
			try {
				body = JSON.parse(text);
			} catch {
				body = undefined;
			}
			if (!isResult(body)) {
				fail(new MediaUploadError('invalid_response', xhr.status));
				return;
			}
			done();
			onProgress?.(100);
			resolve(body);
		};

		signal?.addEventListener('abort', onAbort, { once: true });
		xhr.send(file);
	});
}
