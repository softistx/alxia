import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	mock,
	test,
} from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

type Handlers = {
	onOpen?: () => void;
	onData?: (data: unknown) => void;
	onError?: (error: unknown) => void;
	onComplete?: () => void;
	onUnauthenticated?: () => void;
	skip?: boolean;
};
let handlers: Handlers = {};
let calls: { document: unknown; variables: unknown }[] = [];
let restarts = 0;

void mock.module('@softistx/graphql-client/react', () => ({
	useSubscription: (
		document: unknown,
		variables: unknown,
		options: Handlers,
	) => {
		handlers = options;
		calls.push({ document, variables });
		return {
			restart: () => {
				restarts += 1;
			},
		};
	},
}));

const { useLiveSubscription } = await import('./use-live-subscription');

const globals = globalThis as Record<string, unknown>;
const KEYS = ['window', 'document', 'navigator', 'HTMLElement', 'Node'];
const saved = new Map<string, unknown>();

beforeAll(() => {
	const win = new Window({ url: 'https://app.test/' });
	for (const key of KEYS) {
		saved.set(key, globals[key]);
		Object.defineProperty(globals, key, {
			value: (win as unknown as Record<string, unknown>)[key],
			configurable: true,
			writable: true,
		});
	}
	globals['IS_REACT_ACT_ENVIRONMENT'] = true;
});

afterAll(() => {
	for (const key of KEYS) {
		Object.defineProperty(globals, key, {
			value: saved.get(key),
			configurable: true,
			writable: true,
		});
	}
	globals['IS_REACT_ACT_ENVIRONMENT'] = undefined;
});

beforeEach(() => {
	handlers = {};
	calls = [];
	restarts = 0;
});

type Event = { id: string; version: number };
type Hook = ReturnType<typeof useLiveSubscription<Event, { room: string }>>;

async function mount(
	options: Parameters<typeof useLiveSubscription<Event, { room: string }>>[2],
) {
	const result: { current?: Hook } = {};
	function Probe() {
		result.current = useLiveSubscription<Event, { room: string }>(
			'DOC' as never,
			{ room: 'r1' },
			options,
		);
		return null;
	}
	const root = createRoot(document.createElement('div'));
	await act(async () => root.render(createElement(Probe)));
	return {
		get hook() {
			return result.current as Hook;
		},
		unmount: () => act(async () => root.unmount()),
	};
}

describe('useLiveSubscription', () => {
	test('subscribes with the document and variables', async () => {
		await mount({ onChange: () => {} });
		expect(calls[0]).toEqual({ document: 'DOC', variables: { room: 'r1' } });
	});

	test('status follows the stream', async () => {
		const view = await mount({ onChange: () => {} });
		expect(view.hook.status).toBe('connecting');
		await act(async () => handlers.onOpen?.());
		expect(view.hook.status).toBe('live');
		await act(async () => handlers.onUnauthenticated?.());
		expect(view.hook.status).toBe('stopped');
	});

	test('delivers fresh events to onChange and drops stale ones', async () => {
		const seen: string[] = [];
		await mount({
			keyOf: (e) => e.id,
			versionOf: (e) => e.version,
			onChange: (e) => void seen.push(`${e.id}${e.version}`),
		});
		await act(async () => {
			handlers.onData?.({ id: 'a', version: 2 });
			handlers.onData?.({ id: 'a', version: 1 });
		});
		expect(seen).toEqual(['a2']);
	});

	test('a retryable end restarts the subscription after the backoff', async () => {
		await mount({ onChange: () => {} });
		await act(async () => handlers.onError?.(new TypeError('network')));
		expect(restarts).toBe(0);
		await new Promise((resolve) => setTimeout(resolve, 1100));
		expect(restarts).toBe(1);
	});

	test('retry() after a stop restarts at once', async () => {
		const view = await mount({ onChange: () => {} });
		await act(async () => handlers.onError?.({ httpStatus: 403 }));
		expect(view.hook.status).toBe('stopped');
		await act(async () => view.hook.retry());
		expect(restarts).toBe(1);
		expect(view.hook.status).toBe('connecting');
	});

	test('unmount cancels a pending reconnect', async () => {
		const view = await mount({ onChange: () => {} });
		await act(async () => handlers.onError?.(new TypeError('network')));
		await view.unmount();
		await new Promise((resolve) => setTimeout(resolve, 1100));
		expect(restarts).toBe(0);
	});

	test('the revalidate option runs after a reopen, debounced', async () => {
		let revalidated = 0;
		await mount({
			onChange: () => {},
			revalidate: () => {
				revalidated += 1;
			},
		});
		await act(async () => handlers.onOpen?.());
		await act(async () => handlers.onComplete?.());
		await new Promise((resolve) => setTimeout(resolve, 1100));
		await act(async () => handlers.onOpen?.());
		expect(revalidated).toBe(0);
		await new Promise((resolve) => setTimeout(resolve, 350));
		expect(revalidated).toBe(1);
	});
});
