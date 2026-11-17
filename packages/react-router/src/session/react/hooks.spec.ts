import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import {
	act,
	createElement,
	type ReactNode,
	StrictMode,
	useEffect,
} from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { createMemoryRouter, RouterProvider, redirect } from 'react-router';
import { z } from 'zod';
import { useCodeField } from './use-code-field';
import { useLinkFragment } from './use-link-fragment';
import { useLinkParam } from './use-link-param';
import { signOutAfter, useSignOut } from './use-sign-out';

// A DOM for the specs of this file only: set on `globalThis` for its
// duration, put back after, so the other specs never see it.
const globals = globalThis as Record<string, unknown>;
const KEYS = ['window', 'document', 'navigator', 'HTMLElement', 'Node'];
const saved = new Map<string, unknown>();
let win: Window;

beforeAll(() => {
	win = new Window({ url: 'https://app.test/reset?token=abc&keep=1#h' });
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

type SignOutAction = (args: { request: Request }) => unknown;

async function mount(
	element: ReactNode,
	{
		path = '/reset?token=abc&keep=1',
		signOut = (() => null) as SignOutAction,
	} = {},
) {
	const router = createMemoryRouter(
		[
			{ path: '/reset', element },
			{ path: '/sign-out', action: signOut },
		],
		{ initialEntries: [path] },
	);
	const container = win.document.createElement('div');
	win.document.body.appendChild(container);
	const root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(createElement(RouterProvider, { router }));
	});
	return { container, root, router };
}

type Probe<T> = { current?: T };
const code6 = z.string().regex(/^\d{6}$/, 'six digits');

describe('useLinkParam', () => {
	test('reads the parameter, and leaves the address bar alone by default', async () => {
		let seen: string | null | undefined;
		function Page() {
			seen = useLinkParam('token');
			return null;
		}
		win.happyDOM.setURL('https://app.test/reset?token=abc&keep=1#h');
		await mount(createElement(Page));
		expect(seen).toBe('abc');
		expect(win.location.search).toBe('?token=abc&keep=1');
	});

	test('drop removes only that parameter from the address bar; the value, the history state and the hash stay', async () => {
		let seen: string | null | undefined;
		function Page() {
			seen = useLinkParam('token', { drop: true });
			return null;
		}
		win.happyDOM.setURL('https://app.test/reset?token=abc&keep=1#h');
		win.history.replaceState({ k: 1 }, '', win.location.href);
		await mount(createElement(Page));
		expect(seen).toBe('abc');
		expect(win.location.search).toBe('?keep=1');
		expect(win.location.hash).toBe('#h');
		expect(win.history.state).toEqual({ k: 1 });
	});

	test('absent or empty is null', async () => {
		const seen: Array<string | null> = [];
		function Page() {
			seen.push(useLinkParam('token'));
			return null;
		}
		await mount(createElement(Page), { path: '/reset?token=' });
		expect(seen.at(-1)).toBeNull();
	});

	test('live follows a parameter a redirect adds to the same mounted route', async () => {
		const seen: Array<string | null> = [];
		let mounts = 0;
		function Page() {
			useEffect(() => {
				mounts += 1;
			}, []);
			seen.push(useLinkParam('state', { live: true }));
			return null;
		}
		const { router } = await mount(createElement(Page), { path: '/reset' });
		expect(seen.at(-1)).toBeNull();
		await act(async () => {
			await router.navigate('/reset?state=invalid');
		});
		expect(seen.at(-1)).toBe('invalid');
		await act(async () => {
			await router.navigate('/reset?state=linked');
		});
		expect(seen.at(-1)).toBe('linked');
		await act(async () => {
			await router.navigate('/reset');
		});
		expect(seen.at(-1)).toBeNull();
		expect(mounts).toBe(1);
	});

	test('the default read stays on the first render across a same-route navigation', async () => {
		const seen: Array<string | null> = [];
		function Page() {
			seen.push(useLinkParam('state'));
			return null;
		}
		const { router } = await mount(createElement(Page), { path: '/reset' });
		await act(async () => {
			await router.navigate('/reset?state=linked');
		});
		expect(seen.at(-1)).toBeNull();
	});

	test('live with drop keeps the value after the drop and takes the next one', async () => {
		const seen: Array<string | null> = [];
		function Page() {
			seen.push(useLinkParam('state', { live: true, drop: true }));
			return null;
		}
		win.happyDOM.setURL('https://app.test/reset?state=invalid&keep=1');
		const { router } = await mount(createElement(Page), {
			path: '/reset?state=invalid&keep=1',
		});
		expect(seen.at(-1)).toBe('invalid');
		expect(win.location.search).toBe('?keep=1');
		await act(async () => {
			await router.navigate('/reset?keep=2');
		});
		expect(seen.at(-1)).toBe('invalid');
		// the memory router leaves the address bar alone: set it as a browser would
		win.happyDOM.setURL('https://app.test/reset?keep=2&state=linked');
		await act(async () => {
			await router.navigate('/reset?keep=2&state=linked');
		});
		expect(seen.at(-1)).toBe('linked');
		expect(win.location.search).toBe('?keep=2');
	});

	test('renders on the server', () => {
		function Page() {
			return createElement(
				'p',
				null,
				String(useLinkParam('token', { drop: true })),
			);
		}
		const router = createMemoryRouter(
			[{ path: '/reset', element: createElement(Page) }],
			{ initialEntries: ['/reset?token=abc'] },
		);
		expect(renderToString(createElement(RouterProvider, { router }))).toContain(
			'abc',
		);
	});
});

describe('useLinkFragment', () => {
	test('reads the decoded fragment, undefined before the effect, and leaves the address bar alone by default', async () => {
		const seen: Array<string | null | undefined> = [];
		function Page() {
			seen.push(useLinkFragment());
			return null;
		}
		win.happyDOM.setURL('https://app.test/reset?keep=1#a%20b');
		await mount(createElement(Page));
		expect(seen[0]).toBeUndefined();
		expect(seen.at(-1)).toBe('a b');
		expect(win.location.hash).toBe('#a%20b');
	});

	test('drop removes only the fragment; the path, the query and the history state stay', async () => {
		let seen: string | null | undefined;
		function Page() {
			seen = useLinkFragment({ drop: true });
			return null;
		}
		win.happyDOM.setURL('https://app.test/reset?keep=1#code123');
		win.history.replaceState({ k: 1 }, '', win.location.href);
		await mount(createElement(Page));
		expect(seen).toBe('code123');
		expect(win.location.hash).toBe('');
		expect(win.location.pathname + win.location.search).toBe('/reset?keep=1');
		expect(win.history.state).toEqual({ k: 1 });
	});

	test('survives Strict Mode, whose second effect run finds the fragment gone', async () => {
		let seen: string | null | undefined;
		function Page() {
			seen = useLinkFragment({ drop: true });
			return null;
		}
		win.happyDOM.setURL('https://app.test/reset#code123');
		await mount(createElement(StrictMode, null, createElement(Page)));
		expect(win.location.hash).toBe('');
		expect(seen).toBe('code123');
	});

	test('absent or empty is null, and a malformed escape is kept as is', async () => {
		const seen: Array<string | null | undefined> = [];
		function Page() {
			seen.push(useLinkFragment({ drop: true }));
			return null;
		}
		win.happyDOM.setURL('https://app.test/reset#');
		await mount(createElement(Page));
		expect(seen.at(-1)).toBeNull();
		seen.length = 0;
		win.happyDOM.setURL('https://app.test/reset#100%zz');
		await mount(createElement(Page));
		expect(seen.at(-1)).toBe('100%zz');
	});

	test('renders on the server with nothing read', () => {
		function Page() {
			return createElement('p', null, String(useLinkFragment({ drop: true })));
		}
		const router = createMemoryRouter(
			[{ path: '/reset', element: createElement(Page) }],
			{ initialEntries: ['/reset'] },
		);
		expect(renderToString(createElement(RouterProvider, { router }))).toContain(
			'undefined',
		);
	});
});

describe('useCodeField', () => {
	function Field({
		refusal,
		probe,
	}: {
		refusal?: object | undefined;
		probe: Probe<ReturnType<typeof useCodeField>>;
	}) {
		const field = useCodeField(code6, refusal);
		probe.current = field;
		return createElement('input', {
			ref: field.ref,
			value: field.code,
			onChange: (e: { target: { value: string } }) =>
				field.setCode(e.target.value),
		});
	}

	test('check returns the parsed value, or sets the first message until the next keystroke', async () => {
		const probe: Probe<ReturnType<typeof useCodeField>> = {};
		const { root } = await mount(createElement(Field, { probe }));
		await act(async () => probe.current?.setCode('12'));
		let out: unknown = 'unset';
		await act(async () => {
			out = probe.current?.check();
		});
		expect(out).toBeUndefined();
		expect(probe.current?.error).toBe('six digits');
		await act(async () => probe.current?.setCode('123456'));
		expect(probe.current?.error).toBeUndefined();
		await act(async () => {
			out = probe.current?.check();
		});
		expect(out).toBe('123456');
		root.unmount();
	});

	test('each new refusal clears the code and focuses the input; one there at mount does not', async () => {
		const probe: Probe<ReturnType<typeof useCodeField>> = {};
		const first = {};
		const container = win.document.createElement('div');
		win.document.body.appendChild(container);
		const root = createRoot(container as unknown as Element);
		const render = (refusal?: object) =>
			act(async () => {
				root.render(createElement(Field, { refusal, probe }));
			});
		await render(first);
		await act(async () => probe.current?.setCode('999999'));
		await render(first);
		expect(probe.current?.code).toBe('999999');
		await render({});
		expect(probe.current?.code).toBe('');
		expect(
			win.document.activeElement === container.querySelector('input'),
		).toBe(true);
		await act(async () => probe.current?.setCode('111111'));
		await render({});
		expect(probe.current?.code).toBe('');
		root.unmount();
	});

	test('an asynchronous schema is refused', async () => {
		const probe: Probe<ReturnType<typeof useCodeField>> = {};
		const asyncSchema = {
			'~standard': { validate: async () => ({ value: 1 }) },
		};
		function Page() {
			probe.current = useCodeField(asyncSchema, undefined);
			return null;
		}
		await mount(createElement(Page));
		expect(() => probe.current?.check()).toThrow(TypeError);
	});
});

describe('signOutAfter', () => {
	test('submits after before() settles, and even when it rejects', async () => {
		const order: string[] = [];
		await signOutAfter(
			async () => {
				order.push('before');
				throw new Error('SecurityError');
			},
			() => {
				order.push('submit');
			},
		);
		expect(order).toEqual(['before', 'submit']);
	});
});

describe('useSignOut', () => {
	test('posts {} as JSON to /sign-out after before(), busy meanwhile', async () => {
		const bodies: unknown[] = [];
		const types: Array<string | null> = [];
		const order: string[] = [];
		const probe: Probe<ReturnType<typeof useSignOut>> = {};
		function Page() {
			probe.current = useSignOut({
				before: () => {
					order.push('before');
				},
			});
			return null;
		}
		await mount(createElement(Page), {
			signOut: async ({ request }) => {
				order.push('post');
				types.push(request.headers.get('content-type'));
				bodies.push(await request.json());
				return redirect('/reset');
			},
		});
		expect(probe.current?.busy).toBe(false);
		await act(async () => {
			probe.current?.signOut();
		});
		for (let i = 0; i < 20 && probe.current?.busy; i++) {
			await act(async () => {
				await new Promise((resolve) => setTimeout(resolve, 25));
			});
		}
		expect(order).toEqual(['before', 'post']);
		expect(bodies).toEqual([{}]);
		expect(types[0]).toContain('application/json');
		expect(probe.current?.busy).toBe(false);
	});

	test('posts { next } from the option, and a call’s next wins', async () => {
		const bodies: unknown[] = [];
		const probe: Probe<ReturnType<typeof useSignOut>> = {};
		function Page() {
			probe.current = useSignOut({ next: '/orders' });
			return null;
		}
		await mount(createElement(Page), {
			signOut: async ({ request }) => {
				bodies.push(await request.json());
				return redirect('/reset');
			},
		});
		for (const call of [undefined, { next: '/invoices' }]) {
			await act(async () => {
				probe.current?.signOut(call);
			});
			for (let i = 0; i < 20 && probe.current?.busy; i++) {
				await act(async () => {
					await new Promise((resolve) => setTimeout(resolve, 25));
				});
			}
		}
		expect(bodies).toEqual([{ next: '/orders' }, { next: '/invoices' }]);
	});

	test('an unsafe next is not posted: the body stays {}', async () => {
		const bodies: unknown[] = [];
		const probe: Probe<ReturnType<typeof useSignOut>> = {};
		function Page() {
			probe.current = useSignOut({ next: '//evil.test' });
			return null;
		}
		await mount(createElement(Page), {
			signOut: async ({ request }) => {
				bodies.push(await request.json());
				return redirect('/reset');
			},
		});
		await act(async () => {
			probe.current?.signOut();
		});
		for (let i = 0; i < 20 && probe.current?.busy; i++) {
			await act(async () => {
				await new Promise((resolve) => setTimeout(resolve, 25));
			});
		}
		expect(bodies).toEqual([{}]);
	});
});
