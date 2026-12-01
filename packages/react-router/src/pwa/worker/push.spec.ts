import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { handleNotificationClick, handlePush, sameOriginUrl } from './push';

const ORIGIN = 'https://app.test';
const shown: Array<[string, Record<string, unknown> | undefined]> = [];
const opened: string[] = [];
const navigated: string[] = [];
const focused: string[] = [];
let windows: Array<{ url: string; navigate?: boolean | 'reject' }> = [];

beforeEach(() => {
	shown.length = opened.length = navigated.length = focused.length = 0;
	windows = [];
	Object.assign(globalThis, {
		location: { origin: ORIGIN },
		registration: {
			showNotification: async (t: string, o?: Record<string, unknown>) => {
				shown.push([t, o]);
			},
		},
		clients: {
			matchAll: async () =>
				windows.map((w) => ({
					url: w.url,
					focus: async () => focused.push(w.url),
					...(w.navigate && {
						navigate: async (u: string) => {
							if (w.navigate === 'reject') throw new TypeError('uncontrolled');
							navigated.push(u);
						},
					}),
				})),
			openWindow: async (u: string) => opened.push(u),
		},
	});
});

afterEach(() => {
	for (const key of ['location', 'registration', 'clients'])
		Reflect.deleteProperty(globalThis, key);
});

const pushEvent = (data: { json(): unknown } | null | undefined) => {
	let pending: Promise<unknown> | undefined;
	return {
		event: { data, waitUntil: (p: Promise<unknown>) => (pending = p) },
		done: async () => pending,
	};
};

describe('handlePush', () => {
	test('shows the payload', async () => {
		const { event, done } = pushEvent({
			json: () => ({ title: 'Hi', body: 'B', url: '/x', tag: 't' }),
		});
		handlePush(event, { icon: '/i.png' });
		await done();
		expect(shown).toEqual([
			['Hi', { body: 'B', tag: 't', icon: '/i.png', data: { url: '/x' } }],
		]);
	});

	test('no payload shows the generic title, configurable', async () => {
		for (const [data, options, title] of [
			[null, undefined, 'Notification'],
			[undefined, { fallbackTitle: 'News' }, 'News'],
		] as const) {
			shown.length = 0;
			const { event, done } = pushEvent(data);
			handlePush(event, options);
			await done();
			expect(shown[0]?.[0]).toBe(title);
		}
	});

	test('an unreadable payload shows the generic title', async () => {
		const bad = [
			{
				json: () => {
					throw new SyntaxError('no json');
				},
			},
			{ json: () => 'a string' },
			{ json: () => ({ body: 'no title' }) },
			{ json: () => ({ title: 3 }) },
		];
		for (const data of bad) {
			shown.length = 0;
			const { event, done } = pushEvent(data);
			handlePush(event);
			await done();
			expect(shown).toEqual([['Notification', { data: { url: undefined } }]]);
		}
	});
});

describe('handleNotificationClick', () => {
	const click = (data: unknown) => {
		let pending: Promise<unknown> | undefined;
		let closed = false;
		handleNotificationClick({
			notification: { close: () => (closed = true), data },
			waitUntil: (p) => (pending = p),
		});
		return { closed: () => closed, done: async () => pending };
	};

	test('closes and opens a same-origin url when no window is open', async () => {
		const c = click({ url: '/inbox?x=1' });
		await c.done();
		expect(c.closed()).toBe(true);
		expect(opened).toEqual([`${ORIGIN}/inbox?x=1`]);
	});

	test('focuses an open same-origin window and navigates it to the url', async () => {
		windows = [
			{ url: 'https://other.test/' },
			{ url: `${ORIGIN}/home`, navigate: true },
		];
		await click({ url: '/inbox' }).done();
		expect(navigated).toEqual([`${ORIGIN}/inbox`]);
		expect(focused).toEqual([`${ORIGIN}/home`]);
		expect(opened).toEqual([]);
	});

	test('a navigate that rejects still focuses and opens the url', async () => {
		windows = [{ url: `${ORIGIN}/home`, navigate: 'reject' }];
		await click({ url: '/inbox' }).done();
		expect(focused).toEqual([`${ORIGIN}/home`]);
		expect(opened).toEqual([`${ORIGIN}/inbox`]);
	});

	test('a window without navigate focuses and opens the url', async () => {
		windows = [{ url: `${ORIGIN}/home` }];
		await click({ url: '/inbox' }).done();
		expect(focused).toEqual([`${ORIGIN}/home`]);
		expect(opened).toEqual([`${ORIGIN}/inbox`]);
	});

	test('focuses an open window without a url', async () => {
		windows = [{ url: `${ORIGIN}/home` }];
		await click(undefined).done();
		expect(focused).toEqual([`${ORIGIN}/home`]);
		expect(navigated).toEqual([]);
	});

	test('a cross-origin url is refused: the app opens instead', async () => {
		await click({ url: 'https://evil.test/phish' }).done();
		expect(opened).toEqual([ORIGIN]);
		windows = [{ url: `${ORIGIN}/home`, navigate: true }];
		await click({ url: 'https://evil.test/phish' }).done();
		expect(navigated).toEqual([]);
		expect(focused).toEqual([`${ORIGIN}/home`]);
	});
});

describe('sameOriginUrl', () => {
	test('refuses cross-origin, protocol-relative and script urls', () => {
		expect(sameOriginUrl('//evil.test/x', ORIGIN)).toBeUndefined();
		expect(sameOriginUrl('javascript:alert(1)', ORIGIN)).toBeUndefined();
		expect(sameOriginUrl('http://app.test/x', ORIGIN)).toBeUndefined();
		expect(sameOriginUrl(42, ORIGIN)).toBeUndefined();
		expect(sameOriginUrl('/ok', ORIGIN)).toBe(`${ORIGIN}/ok`);
	});
});
