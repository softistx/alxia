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
import { GuideSheet, highestGuideRole } from './guide';
import type { HelpFlows } from './load';
import { HelpPanel, type HelpPanelProps } from './panel';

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
					createElement('p', { id: 'sheet' }, p.open ? 'open' : 'closed'),
			};
		},
		language: 'fr',
		roles: ['admin'],
		renderButton: ({ onOpen, loading }) =>
			createElement(
				'button',
				{ id: 'help', type: 'button', onClick: onOpen },
				String(loading),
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

	test('one error on failure, then the next open retries', async () => {
		const { props, calls, failNext } = setup();
		failNext(true);
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await flush();
		expect(calls.errors).toBe(1);
		expect(c.querySelector('#sheet')).toBeNull();
		failNext(false);
		await click(c, '#help');
		await flush();
		expect(calls.load).toBe(2);
		expect(c.querySelector('#sheet')?.textContent).toBe('open');
	});

	test('renders nothing without a role, and no sheet when no language has flows', async () => {
		const none = await mount(
			createElement(HelpPanel, setup({ roles: [] }).props),
		);
		expect(none.innerHTML).toBe('');
		const { props } = setup({ load: async () => ({ de: flows }) });
		const c = await mount(createElement(HelpPanel, props));
		await click(c, '#help');
		await flush();
		expect(c.querySelector('#sheet')).toBeNull();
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

describe('GuideSheet', () => {
	test('picks a role, builds the file, and falls back when the role is not allowed', async () => {
		let state: { role: string; file: string; canPick: boolean } | undefined;
		let set: ((r: string) => void) | undefined;
		const render = (roles: string[], initialRole: string) =>
			createElement(GuideSheet, {
				roles,
				initialRole,
				guideUrl: (r: string) => `/g/${r}.pdf`,
				children: (s) => {
					state = s;
					set = s.setRole;
					return null;
				},
			});
		await mount(render(['a', 'b'], 'b'));
		expect(state).toMatchObject({ role: 'b', file: '/g/b.pdf', canPick: true });
		await act(async () => set?.('a'));
		expect(state?.file).toBe('/g/a.pdf');
		await mount(render(['a'], 'zzz'));
		expect(state).toMatchObject({ role: 'a', canPick: false });
	});
});
