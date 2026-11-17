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
import { createRoot } from 'react-dom/client';
import { highestGuideRole, useGuideRole } from './guide';
import type { HelpFlows } from './load';
import {
	type HelpBundle,
	HelpPanel,
	type HelpPanelProps,
	type HelpPanelSheetProps,
} from './panel';

const globals = globalThis as Record<string, unknown>;
const KEYS = ['window', 'document', 'navigator', 'HTMLElement', 'Node'];
const saved = new Map<string, unknown>();
const cleanups: Array<() => void> = [];
let win: Window;

beforeAll(() => {
	win = new Window({ url: 'https://app.test/' });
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
afterEach(() => {
	while (cleanups.length) cleanups.pop()?.();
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

async function mount(node: unknown) {
	const container = win.document.createElement('div');
	win.document.body.appendChild(container);
	const root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(node as never);
	});
	cleanups.push(() => {
		act(() => root.unmount());
		container.remove();
	});
	return container;
}
const flush = () =>
	act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 5));
	});
const click = (c: { querySelector: (s: string) => unknown }, sel: string) =>
	act(async () => {
		(c.querySelector(sel) as { click(): void }).click();
	});

const deferred = <T>() => {
	let resolve!: (v: T) => void;
	let reject!: (e: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
};

const flows = { tag: 'flows' } as unknown as HelpFlows;

function setup(overrides: Partial<HelpPanelProps> = {}) {
	const calls = { load: 0, sheet: 0, errors: 0 };
	let fail = false;
	const props: HelpPanelProps = {
		load: async () => {
			calls.load++;
			if (fail) throw new Error('boom');
			return { en: flows };
		},
		loadSheet: async () => {
			calls.sheet++;
			return {
				default: (p) =>
					createElement(
						'p',
						{ id: 'sheet', onClick: () => p.onOpenChange(false) },
						p.open ? 'open' : 'closed',
					),
			};
		},
		language: 'fr',
		roles: ['admin'],
		renderButton: ({ onOpen, open, loading }) =>
			createElement(
				'button',
				{ id: 'help', type: 'button', onClick: onOpen },
				`${open}:${loading}`,
			),
		onLoadError: () => {
			calls.errors++;
		},
		...overrides,
	};
	return { props, calls, failNext: (v: boolean) => (fail = v) };
}

describe('HelpPanel', () => {
	test('loads nothing until the first open, then once, falling back to en', async () => {
		const { props, calls } = setup();
		const c = await mount(createElement(HelpPanel, props));
		expect(calls.load).toBe(0);
		expect(c.querySelector('#sheet')).toBeNull();
		await click(c, '#help');
		await click(c, '#help');
		await flush();
		expect(calls).toEqual({ load: 1, sheet: 1, errors: 0 });
		expect(c.querySelector('#sheet')?.textContent).toBe('open');
	});

	test('two opens before the flows arrive load once, and the button is loading meanwhile', async () => {
		const gate = deferred<HelpBundle>();
		const { props, calls } = setup({
			load: () => {
				calls.load++;
				return gate.promise;
			},
		});
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await click(c, '#help');
		expect(calls.load).toBe(1);
		expect(c.querySelector('#help')?.textContent).toBe('true:true');
		await act(async () => gate.resolve({ en: flows }));
		await flush();
		expect(c.querySelector('#help')?.textContent).toBe('true:false');
	});

	test('sheetProps reach the sheet next to the panel props', async () => {
		const seen: Array<{ item: string; roles: readonly string[] }> = [];
		const Sheet = (p: HelpPanelSheetProps & { item: string }) => {
			seen.push({ item: p.item, roles: p.roles });
			return createElement('p', { id: 'sheet' }, p.item);
		};
		const { props } = setup();
		const { loadSheet: _unused, ...rest } = props;
		const panel = (item: string) =>
			createElement(HelpPanel<HelpPanelSheetProps & { item: string }>, {
				...rest,
				loadSheet: async () => ({ default: Sheet }),
				sheetProps: { item },
			});
		const root = await mount(panel('a'));
		await click(root, '#help');
		await flush();
		expect(root.querySelector('#sheet')?.textContent).toBe('a');
		expect(seen.at(-1)).toEqual({ item: 'a', roles: ['admin'] });
	});

	test('sheetProps cannot override the panel props', async () => {
		const { props } = setup({
			loadSheet: async () => ({
				default: (p: HelpPanelSheetProps) =>
					createElement('p', { id: 'sheet' }, p.open ? 'open' : 'closed'),
			}),
		});
		const c = await mount(
			createElement(HelpPanel, {
				...props,
				sheetProps: { open: false } as never,
			}),
		);
		await click(c, '#help');
		await flush();
		expect(c.querySelector('#sheet')?.textContent).toBe('open');
	});

	test('the sheet closes through onOpenChange(false)', async () => {
		const { props } = setup();
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await flush();
		await click(c, '#sheet');
		expect(c.querySelector('#sheet')?.textContent).toBe('closed');
		expect(c.querySelector('#help')?.textContent).toBe('false:false');
	});

	test('one error on failure, the panel is closed, then the next open retries', async () => {
		const { props, calls, failNext } = setup();
		failNext(true);
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await flush();
		expect(calls.errors).toBe(1);
		expect(c.querySelector('#help')?.textContent).toBe('false:false');
		expect(c.querySelector('#sheet')).toBeNull();
		failNext(false);
		await click(c, '#help');
		await flush();
		expect(calls.load).toBe(2);
		expect(c.querySelector('#sheet')?.textContent).toBe('open');
	});

	test('a failing loadSheet is one error, even when load fails too', async () => {
		const { props, calls } = setup({
			loadSheet: async () => {
				throw new Error('chunk');
			},
			load: async () => {
				throw new Error('flows');
			},
		});
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await flush();
		expect(calls.errors).toBe(1);
	});

	test('a load that throws synchronously is a failure that can be retried', async () => {
		let n = 0;
		const { props, calls } = setup({
			load: () => {
				n++;
				if (n === 1) throw new Error('sync');
				return Promise.resolve({ en: flows });
			},
		});
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await flush();
		expect(calls.errors).toBe(1);
		await click(c, '#help');
		await flush();
		expect(c.querySelector('#sheet')?.textContent).toBe('open');
	});

	test('a sheet module without a default export is a failure', async () => {
		const { props, calls } = setup({
			loadSheet: (async () => ({})) as never,
		});
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await flush();
		expect(calls.errors).toBe(1);
	});

	test('an onLoadError that throws does not stick the panel', async () => {
		const { props, failNext } = setup({
			onLoadError: () => {
				throw new Error('toast');
			},
		});
		failNext(true);
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await flush();
		failNext(false);
		await click(c, '#help');
		await flush();
		expect(c.querySelector('#sheet')?.textContent).toBe('open');
	});

	test('an unmount while loading reports nothing', async () => {
		const gate = deferred<HelpBundle>();
		const { props, calls } = setup({ load: () => gate.promise });
		const container = win.document.createElement('div');
		win.document.body.appendChild(container);
		const root = createRoot(container as unknown as Element);
		await act(async () => {
			root.render(createElement(HelpPanel, props) as never);
		});
		await click(container, '#help');
		await act(async () => root.unmount());
		await act(async () => gate.reject(new Error('late')));
		await flush();
		expect(calls.errors).toBe(0);
	});

	test('renders nothing without a role; with no flows for either language the button stays loading', async () => {
		const none = await mount(
			createElement(HelpPanel, setup({ roles: [] }).props),
		);
		expect(none.innerHTML).toBe('');
		const { props } = setup({ load: async () => ({ de: flows }) });
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await flush();
		expect(c.querySelector('#sheet')).toBeNull();
		expect(c.querySelector('#help')?.textContent).toBe('true:true');
	});
});

describe('highestGuideRole', () => {
	test('first of the order the viewer may read, else first role, else fallback', () => {
		const order = ['admin', 'author', 'learner'];
		expect(highestGuideRole(['learner', 'author'], order)).toBe('author');
		expect(highestGuideRole(['x'], order)).toBe('x');
		expect(highestGuideRole([], order)).toBe('learner');
	});
});

describe('useGuideRole', () => {
	test('picks a role, builds the file, and clamps a role that is not allowed', async () => {
		let state: ReturnType<typeof useGuideRole> | undefined;
		const Probe = (p: { roles: string[]; initialRole: string }) => {
			state = useGuideRole({ ...p, guideUrl: (r) => `/g/${r}.pdf` });
			return null;
		};
		await mount(createElement(Probe, { roles: ['a', 'b'], initialRole: 'b' }));
		expect(state).toMatchObject({ role: 'b', file: '/g/b.pdf', canPick: true });
		await act(async () => state?.setRole('a'));
		expect(state?.file).toBe('/g/a.pdf');
		await act(async () => state?.setRole('zzz'));
		expect(state?.role).toBe('a');
		await mount(createElement(Probe, { roles: ['a'], initialRole: 'zzz' }));
		expect(state).toMatchObject({ role: 'a', canPick: false });
	});
});

// Type-level checks (run by `tsc`): the sheet's extra props decide whether
// `sheetProps` is required.
declare const sheetWithItem: () => Promise<{
	default: (p: HelpPanelSheetProps & { item: string }) => null;
}>;
declare const plainSheet: () => Promise<{
	default: (p: HelpPanelSheetProps) => null;
}>;
declare const base: Omit<HelpPanelProps, 'loadSheet' | 'sheetProps'>;
export const typeChecks = () => [
	HelpPanel({
		...base,
		loadSheet: sheetWithItem,
		sheetProps: { item: 'a' },
	}),
	// @ts-expect-error the sheet needs `item`
	HelpPanel({ ...base, loadSheet: sheetWithItem }),
	HelpPanel({
		...base,
		loadSheet: sheetWithItem,
		// @ts-expect-error `item` is a string
		sheetProps: { item: 1 },
	}),
	HelpPanel({ ...base, loadSheet: plainSheet }),
	// @ts-expect-error a sheet without extra props takes no sheetProps
	HelpPanel({ ...base, loadSheet: plainSheet, sheetProps: { item: 'a' } }),
];
