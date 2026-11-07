import { describe, expect, test } from 'bun:test';
import { defineMediaKind, type MediaKindInput } from './kind';

const ok = {
	name: 'avatars',
	accept: ['image/png'],
	maxBytes: 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
};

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
});
