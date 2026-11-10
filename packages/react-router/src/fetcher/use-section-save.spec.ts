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
import type { SectionResult } from '../errors/section-action';
import type { SectionForm } from './section-form';
import { useRowSave } from './use-row-save';
import { type SectionSave, useSectionSave } from './use-section-save';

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

type Values = { name: string };

/** A form with the four methods the hooks use, recording what they are given. */
function fakeForm(): SectionForm<Values, Values> & {
	values: Values;
	errors: Record<string, string>;
	focused: string[];
} {
	const form = {
		values: { name: 'Draft' },
		errors: {} as Record<string, string>,
		focused: [] as string[],
		handleSubmit: (onValid: (values: Values) => unknown) => async () => {
			await onValid(form.values);
		},
		reset: (values?: Values) => {
			if (values) form.values = { ...values };
		},
		setError: (name: string, error: { message: string }) => {
			form.errors[name] = error.message;
		},
		setFocus: (name: string) => {
			form.focused.push(name);
		},
	};
	return form as never;
}

const page = {
	save: undefined as SectionSave | undefined,
	form: fakeForm(),
	saved: 0,
	refilled: 0,
	posted: [] as unknown[],
	unchanged: false,
	record: 'Stored',
	fresh: undefined as string | undefined,
	editing: true,
	openedVersions: [] as number[],
	version: 1,
};

function SectionPage() {
	page.save = useSectionSave({
		form: page.form,
		intent: 'identity',
		toInput: (values) => (page.unchanged ? null : { ...values, version: 3 }),
		record: { name: page.record },
		onSaved: () => {
			page.saved += 1;
		},
		onRefilled: () => {
			page.refilled += 1;
		},
	});
	return createElement(
		'p',
		{ 'data-testid': 'notice' },
		JSON.stringify(page.save.notice),
	);
}

function RowPage() {
	page.save = useRowSave({
		form: page.form,
		editing: page.editing,
		intent: 'update',
		record: { name: page.record },
		version: page.version,
		toRequest: (values, version) => {
			page.openedVersions.push(version);
			return { id: 'r1', input: values, version };
		},
		onSaved: () => {
			page.saved += 1;
		},
	});
	return null;
}

async function mount(answer: SectionResult, Page: () => unknown = SectionPage) {
	page.form = fakeForm();
	page.saved = 0;
	page.refilled = 0;
	page.posted = [];
	page.unchanged = false;
	page.record = 'Stored';
	page.fresh = undefined;
	page.editing = true;
	page.version = 1;
	page.openedVersions = [];
	const router = createMemoryRouter(
		[
			{
				path: '/',
				HydrateFallback: () => null,
				element: createElement(Page as () => null),
				// A revalidation reads the record again.
				loader: () => {
					if (page.fresh !== undefined) page.record = page.fresh;
					return null;
				},
				action: async ({ request }) => {
					page.posted.push(await request.json());
					return answer;
				},
			},
		],
		{ initialEntries: ['/'] },
	);
	const host = dom.document.createElement('div');
	dom.document.body.innerHTML = '';
	dom.document.body.appendChild(host);
	root = createRoot(host as unknown as Element);
	await act(async () => {
		root?.render(createElement(RouterProvider, { router }));
	});
	return host;
}

const submit = async () => {
	await act(async () => {
		await page.save?.onSubmit();
	});
};

const wait = (ms: number) =>
	act(async () => {
		await new Promise((resolve) => setTimeout(resolve, ms));
	});

/** The notice the page drew: empty text is no notice. */
const noticeOf = () => {
	const text = dom.document.querySelector('[data-testid=notice]')?.textContent;
	return text ? JSON.parse(text) : undefined;
};

const stale: SectionResult = {
	ok: false,
	intent: 'identity',
	stale: true,
	error: 'Changed.',
	fieldErrors: {},
};

describe('useSectionSave', () => {
	test('posts the intent with the section input as JSON', async () => {
		await mount({ ok: true, intent: 'identity' });
		await submit();
		expect(page.posted).toEqual([
			{ intent: 'identity', name: 'Draft', version: 3 },
		]);
	});

	test('a save that went through resets the form with the record and ends the edit', async () => {
		await mount({ ok: true, intent: 'identity' });
		await submit();
		expect(page.form.values.name).toBe('Stored');
		expect(page.saved).toBe(1);
	});

	test("another section's answer is ignored", async () => {
		await mount({ ok: true, intent: 'contact' });
		await submit();
		expect(page.saved).toBe(0);
		expect(page.form.values.name).toBe('Draft');
	});

	test("a field's refusal is set on the field and focused, the edit stays open", async () => {
		await mount({
			ok: false,
			intent: 'identity',
			stale: false,
			error: '',
			fieldErrors: { name: 'Too short.' },
		});
		await submit();
		expect(page.form.errors).toEqual({ name: 'Too short.' });
		expect(page.form.focused).toEqual(['name']);
		expect(page.saved).toBe(0);
		expect(noticeOf()).toBeUndefined();
	});

	test("a refusal's own message is an error notice", async () => {
		await mount({
			ok: false,
			intent: 'identity',
			stale: false,
			error: 'Nope.',
			fieldErrors: {},
		});
		await submit();
		expect(noticeOf()).toEqual({ kind: 'error', message: 'Nope.' });
	});

	test('a stale version is a notice; reload revalidates then refills the form', async () => {
		await mount(stale);
		await submit();
		expect(noticeOf()).toMatchObject({ kind: 'stale' });
		expect(page.saved).toBe(0);
		page.fresh = "Colleague's";
		await act(async () => {
			page.save?.notice?.kind === 'stale' && page.save.notice.reload();
		});
		await wait(200);
		expect(page.form.values.name).toBe("Colleague's");
		expect(page.refilled).toBe(1);
		expect(noticeOf()).toBeUndefined();
	});

	test('null input posts nothing, resets the form and ends the edit', async () => {
		await mount({ ok: true, intent: 'identity' });
		page.unchanged = true;
		await submit();
		expect(page.posted).toEqual([]);
		expect(page.form.values.name).toBe('Stored');
		expect(page.saved).toBe(1);
	});

	test('cancel puts the form back on the record', async () => {
		await mount({ ok: true, intent: 'identity' });
		await act(async () => page.save?.onCancel());
		expect(page.form.values.name).toBe('Stored');
	});
});

describe('useRowSave', () => {
	test('a reload re-bases the version the row posts', async () => {
		await mount(
			{ ok: false, intent: 'update', stale: true, error: '', fieldErrors: {} },
			RowPage,
		);
		await submit();
		page.version = 2;
		page.fresh = 'Newer';
		await act(async () => {
			page.save?.notice?.kind === 'stale' && page.save.notice.reload();
		});
		await wait(200);
		await submit();
		expect(page.openedVersions.at(-1)).toBe(2);
	});

	test('opening resets the form to the record', async () => {
		await mount({ ok: true, intent: 'update' }, RowPage);
		expect(page.form.values.name).toBe('Stored');
	});

	test('posts the version the row was opened on', async () => {
		await mount({ ok: true, intent: 'update' }, RowPage);
		page.version = 1;
		await submit();
		expect(page.openedVersions).toEqual([1]);
		expect(page.posted).toEqual([
			{ intent: 'update', id: 'r1', input: { name: 'Stored' }, version: 1 },
		]);
	});
});
