import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { MediaUploadError } from './error';
import { uploadMedia } from './upload';

class FakeXhr {
	static last: FakeXhr;
	method = '';
	url = '';
	headers: Record<string, string> = {};
	body: unknown;
	status = 0;
	responseText = '';
	responseHeaders: Record<string, string> = {};
	responseType = '';
	timeout = 0;
	aborted = false;
	upload: { onprogress?: (event: unknown) => void } = {};
	onload?: () => void;
	onerror?: () => void;
	onabort?: () => void;
	ontimeout?: () => void;
	constructor() {
		FakeXhr.last = this;
	}
	open(method: string, url: string) {
		this.method = method;
		this.url = url;
	}
	setRequestHeader(name: string, value: string) {
		this.headers[name] = value;
	}
	send(body: unknown) {
		this.body = body;
	}
	abort() {
		this.aborted = true;
		this.onabort?.();
	}
	getResponseHeader(name: string): string | null {
		return this.responseHeaders[name.toLowerCase()] ?? null;
	}
	answer(status: number, text: string, headers: Record<string, string> = {}) {
		this.responseHeaders = headers;
		this.status = status;
		this.responseText = text;
		this.onload?.();
	}
}

const original = globalThis.XMLHttpRequest;
beforeEach(() => {
	globalThis.XMLHttpRequest = FakeXhr as never;
});
afterEach(() => {
	globalThis.XMLHttpRequest = original;
});

const file = new File(['abc'], 'a.png', { type: 'image/png' });
const stored = { key: 'k1', contentType: 'image/png', size: 3 };

test('a file with no type goes as octet-stream, and timeoutMs is set', async () => {
	globalThis.XMLHttpRequest = FakeXhr as never;
	const promise = uploadMedia('k', new Blob(['x']), { timeoutMs: 5000 });
	expect(FakeXhr.last.headers['content-type']).toBe('application/octet-stream');
	expect(FakeXhr.last.timeout).toBe(5000);
	FakeXhr.last.answer(200, JSON.stringify(stored));
	await promise;
});

const failure = async (promise: Promise<unknown>) => {
	try {
		await promise;
	} catch (error) {
		return error as MediaUploadError;
	}
	throw new Error('did not reject');
};

describe('uploadMedia', () => {
	test('PUTs the raw file and resolves the stored answer', async () => {
		const promise = uploadMedia('question-files', file);
		const xhr = FakeXhr.last;
		expect(xhr.method).toBe('PUT');
		expect(xhr.url).toBe('/media/question-files');
		expect(xhr.headers['content-type']).toBe('image/png');
		expect(xhr.body).toBe(file);
		xhr.answer(200, JSON.stringify(stored));
		expect(await promise).toEqual(stored);
	});

	test('basePath, a trailing slash and the kind are handled; headers go', async () => {
		const promise = uploadMedia('a b', file, {
			basePath: '/files/',
			headers: { 'x-client': 'web' },
		});
		const xhr = FakeXhr.last;
		expect(xhr.url).toBe('/files/a%20b');
		expect(xhr.headers['x-client']).toBe('web');
		xhr.answer(201, JSON.stringify(stored));
		await promise;
	});

	test('query adds parameters, encoded, leaving out undefined and null', async () => {
		const promise = uploadMedia('image', file, {
			query: { fx: 0.4, fy: 0.6, label: 'a b&c', none: undefined, nil: null },
		});
		const xhr = FakeXhr.last;
		expect(xhr.url).toBe('/media/image?fx=0.4&fy=0.6&label=a+b%26c');
		xhr.answer(200, JSON.stringify(stored));
		await promise;
	});

	test('no query or an empty one leaves the url bare', async () => {
		const promise = uploadMedia('image', file, { query: {} });
		expect(FakeXhr.last.url).toBe('/media/image');
		FakeXhr.last.answer(200, JSON.stringify(stored));
		await promise;
	});

	test('a refusal carries its JSON body', async () => {
		const promise = uploadMedia('image', file);
		FakeXhr.last.answer(
			422,
			JSON.stringify({ error: 'media.unprocessable', reason: 'too small' }),
		);
		const error = await failure(promise);
		expect(error.reason).toBe('failed');
		expect(error.status).toBe(422);
		expect(error.code).toBe('media.unprocessable');
		expect(error.body).toEqual({
			error: 'media.unprocessable',
			reason: 'too small',
		});
	});

	test('a refusal that is no JSON object has no body', async () => {
		for (const text of ['<html>', '[1]', 'null', '']) {
			const promise = uploadMedia('image', file);
			FakeXhr.last.answer(500, text);
			const error = await failure(promise);
			expect(error.body).toBeUndefined();
			expect(error.code).toBeUndefined();
		}
	});

	test('reports progress as a percent, then 100 once stored', async () => {
		const seen: number[] = [];
		const promise = uploadMedia('k', file, { onProgress: (p) => seen.push(p) });
		const xhr = FakeXhr.last;
		xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 });
		xhr.upload.onprogress?.({ lengthComputable: true, loaded: 2, total: 4 });
		xhr.upload.onprogress?.({ lengthComputable: false, loaded: 3, total: 0 });
		expect(seen).toEqual([25, 50]);
		xhr.answer(200, JSON.stringify(stored));
		await promise;
		expect(seen).toEqual([25, 50, 100]);
	});

	test('aborts through the signal', async () => {
		const controller = new AbortController();
		const promise = uploadMedia('k', file, { signal: controller.signal });
		controller.abort();
		const error = await failure(promise);
		expect(error).toBeInstanceOf(MediaUploadError);
		expect(error.reason).toBe('aborted');
		expect(FakeXhr.last.aborted).toBe(true);
	});

	test('a signal already aborted sends nothing', async () => {
		const before = FakeXhr.last;
		const error = await failure(
			uploadMedia('k', file, { signal: AbortSignal.abort() }),
		);
		expect(error.reason).toBe('aborted');
		expect(FakeXhr.last).toBe(before);
	});

	test.each([
		[401, 'unauthenticated'],
		[403, 'forbidden'],
		[411, 'length_required'],
		[413, 'too_large'],
		[415, 'type_refused'],
		[429, 'rate_limited'],
		[503, 'unavailable'],
		[504, 'timeout'],
		[500, 'failed'],
		[422, 'failed'],
	])('status %d is %s', async (status, reason) => {
		const promise = uploadMedia('k', file);
		FakeXhr.last.answer(status, JSON.stringify({ error: 'some_code' }));
		const error = await failure(promise);
		expect(error).toBeInstanceOf(MediaUploadError);
		expect(error.status).toBe(status);
		expect(error.reason).toBe(reason as never);
		expect(error.code).toBe('some_code');
	});

	describe('retryAfter on a 429', () => {
		const wait = async (headers: Record<string, string>, status = 429) => {
			const promise = uploadMedia('k', file);
			FakeXhr.last.answer(status, '{"error":"rate_limited"}', headers);
			return failure(promise);
		};

		test('integer seconds', async () => {
			const error = await wait({ 'retry-after': '125' });
			expect(error.reason).toBe('rate_limited');
			expect(error.retryAfter).toBe(125);
		});

		test('an HTTP date is the seconds left until it', async () => {
			const at = new Date(Date.now() + 90_000).toUTCString();
			const error = await wait({ 'retry-after': at });
			expect(error.retryAfter).toBeGreaterThanOrEqual(88);
			expect(error.retryAfter).toBeLessThanOrEqual(90);
		});

		test('a date in the past is 0', async () => {
			const at = new Date(Date.now() - 60_000).toUTCString();
			expect((await wait({ 'retry-after': at })).retryAfter).toBe(0);
		});

		test('absent or invalid is undefined', async () => {
			expect((await wait({})).retryAfter).toBeUndefined();
			expect(
				(await wait({ 'retry-after': 'soon' })).retryAfter,
			).toBeUndefined();
			expect((await wait({ 'retry-after': '-5' })).retryAfter).toBeUndefined();
			expect((await wait({ 'retry-after': '' })).retryAfter).toBeUndefined();
		});

		test('a 503 carries it too', async () => {
			const error = await wait({ 'retry-after': '30' }, 503);
			expect(error.reason).toBe('unavailable');
			expect(error.retryAfter).toBe(30);
		});
	});

	test('a refusal that is not JSON has no code', async () => {
		const promise = uploadMedia('k', file);
		FakeXhr.last.answer(502, '<html>bad gateway</html>');
		const error = await failure(promise);
		expect(error.reason).toBe('unavailable');
		expect(error.code).toBeUndefined();
	});

	test('a network error and a transport timeout', async () => {
		let promise = uploadMedia('k', file);
		FakeXhr.last.onerror?.();
		expect((await failure(promise)).reason).toBe('network');
		promise = uploadMedia('k', file);
		FakeXhr.last.ontimeout?.();
		expect((await failure(promise)).reason).toBe('timeout');
	});

	test('a 2xx without a key is invalid_response', async () => {
		for (const text of ['', 'nope', '{}', '{"key":3}', '{"key":"k"}']) {
			const promise = uploadMedia('k', file);
			FakeXhr.last.answer(200, text);
			const error = await failure(promise);
			expect(error.reason).toBe('invalid_response');
			expect(error.status).toBe(200);
		}
	});
});
