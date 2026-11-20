import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { defineMediaKind, type MediaKindInput } from './kind';
import { mediaRoutes } from './routes';

const ok = {
	name: 'avatars',
	accept: ['image/png'],
	maxBytes: 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
};

describe('defineMediaKind accept: "*"', () => {
	test('declares a kind that takes any type, with the default sniff', () => {
		const kind = defineMediaKind({ ...ok, accept: '*' });
		expect(kind.accept).toEqual(['*']);
		expect(kind.sniff).toBe(true);
	});

	test('a single type is a list', () => {
		expect(() =>
			defineMediaKind({
				...ok,
				// @ts-expect-error a single type is a list
				accept: 'image/png',
			}),
		).toThrow('accept lists no content type');
	});

	test('takes app-written sizes beside accept: "*", and refuses renditions', () => {
		expect(
			defineMediaKind({ ...ok, accept: '*', sizes: ['thumb'] }).sizes,
		).toEqual(['thumb']);
		expect(() =>
			defineMediaKind({
				...ok,
				accept: '*',
				sizes: ['thumb'],
				renditions: { types: ['image/webp'], make: async () => [] },
			}),
		).toThrow("accept: '*' takes no renditions");
	});
});

describe('defineMediaKind', () => {
	test('normalises a kind', () => {
		const kind = defineMediaKind({ ...ok, accept: ['image/png', 'image/png'] });
		expect(kind).toMatchObject({
			name: 'avatars',
			accept: ['image/png'],
			maxBytes: 1024,
			public: false,
			sniff: true,
			sizes: [],
			authorizeDelete: undefined,
			throttle: undefined,
			quota: undefined,
		});
	});

	test('a public kind needs no authorizeRead, and reads without a check', async () => {
		const { authorizeRead: _, ...rest } = ok;
		const kind = defineMediaKind({ ...rest, public: true });
		expect(kind.public).toBe(true);
		expect(await kind.authorizeRead({} as never, 'k')).toBe(true);
	});

	test('a private kind without authorizeRead throws', () => {
		const { authorizeRead: _, ...rest } = ok;
		expect(() => defineMediaKind(rest as never)).toThrow('authorizeRead');
	});

	test.each([
		[{ name: 'Bad Name' }, 'name'],
		[{ name: '../x' }, 'name'],
		[{ maxBytes: 0 }, 'maxBytes'],
		[{ maxBytes: 1.5 }, 'maxBytes'],
		[{ accept: [] }, 'accept lists no content type'],
		[{ accept: ['image/*'] }, 'exact content type'],
		[{ accept: ['image/png; charset=x'] }, 'exact content type'],
		[{ accept: ['IMAGE/PNG'] }, 'exact content type'],
		[
			{ accept: ['text/x-unknown'] },
			'no signature is known for text/x-unknown',
		],
		[{ sizes: ['../x'] }, 'is not a name'],
	])('refuses %p', (patch, message) => {
		expect(() => defineMediaKind({ ...ok, ...patch } as never)).toThrow(
			message,
		);
	});

	test('sniff: false takes a type nobody can sniff', () => {
		const kind = defineMediaKind({ ...ok, accept: ['text/csv'], sniff: false });
		expect(kind.accept).toEqual(['text/csv']);
		expect(kind.sniff).toBe(false);
	});

	test("sniff: 'known' takes a kind mixing sniffable and unsniffable types", () => {
		const docx =
			'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
		const kind = defineMediaKind({
			...ok,
			accept: ['application/pdf', docx],
			sniff: 'known',
		});
		expect(kind.accept).toEqual(['application/pdf', docx]);
		expect(kind.sniff).toBe('known');
	});

	test('the default still refuses a type nobody can sniff, pointing at sniff: known', () => {
		expect(() =>
			defineMediaKind({ ...ok, accept: ['application/pdf', 'text/csv'] }),
		).toThrow(/sniff: 'known'/);
	});
});

describe('the types of a kind', () => {
	/** Compiled, never run: the runtime checks have specs of their own above. */
	const typed = (fn: () => unknown) => fn;
	const { authorizeRead: _, ...unchecked } = ok;

	test('a kind is public or names authorizeRead, never both, never neither', () => {
		typed(() => {
			defineMediaKind(ok);
			defineMediaKind({ ...unchecked, public: true });
			defineMediaKind({ ...ok, public: false });
			// @ts-expect-error public: true takes no authorizeRead
			defineMediaKind({ ...ok, public: true });
			// @ts-expect-error a private kind names authorizeRead
			defineMediaKind(unchecked);
			// @ts-expect-error public: false is a private kind
			defineMediaKind({ ...unchecked, public: false });
			// @ts-expect-error the same rule on the input type
			const input: MediaKindInput = unchecked;
			return input;
		});
	});

	test('the callbacks read what Requires names, and no more', () => {
		typed(() => {
			defineMediaKind<{ viewer: string }>({
				...ok,
				authorizeWrite: ({ viewer }) => viewer === 'w',
			});
			defineMediaKind<{ viewer: string }>({
				...ok,
				// @ts-expect-error session is not in Requires
				authorizeWrite: ({ session }) => session === 'w',
			});
			defineMediaKind({
				...ok,
				// @ts-expect-error a check answers a boolean
				authorizeWrite: () => 'yes',
			});
		});
	});

	test('mediaRoutes needs an app that provides what the kinds Require', () => {
		typed(() => {
			const bucket = {} as never;
			const viewerKind = defineMediaKind<{ viewer: string }>(ok);
			const withViewer = alxia().derive(() => ({ viewer: 'v' }));
			withViewer.plugin(mediaRoutes([viewerKind], { bucket }));
			// @ts-expect-error the app has no viewer
			alxia().plugin(mediaRoutes([viewerKind], { bucket }));
		});
	});

	test('kinds with different Requires in one array: TypeScript picks the first and the others must fit it', () => {
		typed(() => {
			const bucket = {} as never;
			const a = defineMediaKind<{ viewer: string }>(ok);
			const b = defineMediaKind<{ tenant: string }>(ok);
			const both = alxia().derive(() => ({ viewer: 'v', tenant: 't' }));
			// Requires is inferred from the array: a kind needing `tenant` does not
			// fit an array inferred as `{ viewer }`. Mount one call per Requires.
			// @ts-expect-error mixed Requires in one array do not compile
			both.plugin(mediaRoutes([a, b], { bucket }));
			both.plugin(mediaRoutes([a], { bucket }));
			both.plugin(mediaRoutes([b], { bucket }));
		});
	});
});
