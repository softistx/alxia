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
	answer(status: number, text: string) {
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
