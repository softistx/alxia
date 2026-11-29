import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	test,
} from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { useJsonFetcher } from './use-json-fetcher';

const dom = new Window({ url: 'http://localhost/' });
let root: Root | undefined;

beforeAll(() => {
	Object.assign(globalThis, {
		window: dom,
		document: dom.document,
		IS_REACT_ACT_ENVIRONMENT: true,
	});
});

// `bun test` shares its globals: a DOM left here changes what other files render.
afterAll(() => {
	for (const name of ['window', 'document', 'IS_REACT_ACT_ENVIRONMENT']) {
		Reflect.deleteProperty(globalThis, name);
	}
});

afterEach(async () => {
	await act(async () => root?.unmount());
	root = undefined;
});

type Answer = { ok: boolean; error?: string } | null;
type Hook = ReturnType<typeof useJsonFetcher<() => Promise<Answer>>>;

/** A page whose action answers from `answers`, in order. */
async function mount(answers: Answer[]) {
	const probe: { hook?: Hook } = {};
	const Page = () => {
		probe.hook = useJsonFetcher<() => Promise<Answer>>();
		return null;
	};
	const router = createMemoryRouter(
		[
			{
				path: '/',
				element: createElement(Page),
				action: () => answers.shift(),
			},
		],
		{ initialEntries: ['/'] },
	);
	const container = dom.document.createElement('div');
	dom.document.body.appendChild(container);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root?.render(createElement(RouterProvider, { router }));
	});
	return probe;
}

/** Posts inside act (without awaiting the answer), then lets the action answer. */
async function send(probe: { hook?: Hook }, body: Record<string, number>) {
	let pending: ReturnType<Hook['post']> | undefined;
	await act(async () => {
		pending = probe.hook?.post(body);
	});
	await act(async () => new Promise((r) => setTimeout(r, 20)));
	return pending;
}

describe('useJsonFetcher post', () => {
	test('resolves with the answer, a refusal included, and still sets fetcher.data', async () => {
		const probe = await mount([
			{ ok: true },
			{ ok: false, error: 'Title taken.' },
		]);
		expect(await send(probe, { a: 1 })).toEqual({ ok: true });
		expect(probe.hook?.fetcher.data).toEqual({ ok: true });
		expect(await send(probe, { a: 2 })).toEqual({
			ok: false,
			error: 'Title taken.',
		});
		expect(probe.hook?.fetcher.data).toEqual({
			ok: false,
			error: 'Title taken.',
		});
	});

	test('a caller ignoring the result is unaffected; an action answering nothing resolves undefined', async () => {
		const probe = await mount([{ ok: true }, null]);
		await send(probe, { a: 1 });
		expect(probe.hook?.fetcher.data).toEqual({ ok: true });
		expect(await send(probe, { a: 2 })).toBeUndefined();
	});

	test('a call replaced by a newer one resolves undefined, never rejects', async () => {
		const probe = await mount([{ ok: true }, { ok: false, error: 'x' }]);
		let older: ReturnType<Hook['post']> | undefined;
		let newer: ReturnType<Hook['post']> | undefined;
		await act(async () => {
			older = probe.hook?.post({ a: 1 });
			newer = probe.hook?.post({ a: 2 });
		});
		await act(async () => new Promise((r) => setTimeout(r, 20)));
		expect(await older).toBeUndefined();
		expect(await newer).toBeDefined();
	});
});
