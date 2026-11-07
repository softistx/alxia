import { describe, expect, test } from 'bun:test';
import { defineMediaKind } from './kind';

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
