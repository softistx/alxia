import { describe, expect, test } from 'bun:test';
import { sessionCookies } from './cookies';
import { signedSession } from './signed';

const NOW = Date.parse('2026-10-10T08:00:00.000Z');
const SECRET = 'a-secret-of-at-least-thirty-two-bytes!!';
const make = (extra: Record<string, unknown> = {}) =>
	signedSession({
		secret: SECRET,
		name: 'my-app_operator',
		maxAge: 3600,
		secure: true,
		...extra,
	});
const pair = (header: string) => header.split('; ')[0] as string;
const requestWith = (cookie: string) =>
	new Request('http://my-app.test/', { headers: { cookie } });
const cookieValue = (header: string) =>
	decodeURIComponent(pair(header).split('=').slice(1).join('='));
const cookieOf = (name: string, value: string) =>
	`${name}=${encodeURIComponent(value)}`;

describe('commit', async () => {
	test('secure: __Host- name, HttpOnly, Path=/, no Domain, Max-Age of the lifetime', async () => {
		const header = await make().commit(NOW);
		const [first, ...attributes] = header.split('; ');
		expect(first?.startsWith('__Host-my-app_operator=')).toBe(true);
		expect(attributes).toEqual([
			'Max-Age=3600',
			'Path=/',
			'HttpOnly',
			'Secure',
			'SameSite=Lax',
		]);
		expect(header).not.toContain('Domain');
	});

	test('not secure: the base name, no Secure', async () => {
		const header = await make({ secure: false }).commit(NOW);
		expect(header.startsWith('my-app_operator=')).toBe(true);
		expect(header).not.toContain('Secure');
	});

	test('the value is <expiresAt>.<nonce>.<mac>, the expiry in the signed part', async () => {
		const [expiresAt, nonce, mac] = cookieValue(await make().commit(NOW)).split(
			'.',
		);
		expect(Number(expiresAt)).toBe(NOW + 3_600_000);
		expect(nonce).toMatch(/^[A-Za-z0-9_-]{16,}$/);
		expect(mac).toMatch(/^[A-Za-z0-9_-]{43}$/);
	});

	test('two commits carry two nonces', async () => {
		const session = make();
		expect(cookieValue(await session.commit(NOW))).not.toBe(
			cookieValue(await session.commit(NOW)),
		);
	});
});

describe('sameSite', async () => {
	test('strict', async () => {
		expect(await make({ sameSite: 'strict' }).commit(NOW)).toEndWith(
			'; SameSite=Strict',
		);
	});
	test('none', async () => {
		expect(await make({ sameSite: 'none' }).commit(NOW)).toEndWith(
			'; SameSite=None',
		);
	});
	test('destroy carries it too', async () => {
		expect(make({ sameSite: 'strict' }).destroy()).toEndWith(
			'; SameSite=Strict',
		);
	});
	test('sessionCookies: Lax by default, Strict on request', async () => {
		const base = { session: 'my-app_session', secure: true } as const;
		expect(
			sessionCookies(base).commit('t', '2026-10-10T20:00:00Z', NOW),
		).toEndWith('; SameSite=Lax');
		const strict = sessionCookies({ ...base, sameSite: 'strict' });
		expect(strict.commit('t', '2026-10-10T20:00:00Z', NOW)).toEndWith(
			'; SameSite=Strict',
		);
		expect(strict.destroy()).toEndWith('; SameSite=Strict');
	});
	test('an unknown value throws', () => {
		expect(() => make({ sameSite: 'sometimes' })).toThrow(TypeError);
	});
});

describe('destroy', async () => {
	test('Max-Age=0 and an empty value', async () => {
		expect(make().destroy()).toBe(
			'__Host-my-app_operator=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax',
		);
	});
});

describe('valid', async () => {
	const sent = async (session = make(), now = NOW) =>
		requestWith(pair(await session.commit(now)));

	test('a fresh cookie is valid', async () => {
		const session = make();
		expect(await session.valid(await sent(session), NOW + 1000)).toBe(true);
	});

	test('no cookie', async () => {
		expect(await make().valid(new Request('http://my-app.test/'))).toBe(false);
	});

	test('expired', async () => {
		const session = make();
		expect(await session.valid(await sent(session), NOW + 3_600_001)).toBe(
			false,
		);
		expect(await session.valid(await sent(session), NOW + 3_600_000)).toBe(
			false,
		);
	});

	test('a cookie signed with another secret', async () => {
		const other = make({ secret: 'another-secret-of-at-least-32-bytes!!!' });
		expect(await make().valid(await sent(other), NOW)).toBe(false);
	});

	test('a tampered MAC', async () => {
		const session = make();
		const value = cookieValue(await session.commit(NOW));
		const flipped = value.endsWith('A')
			? `${value.slice(0, -1)}B`
			: `${value.slice(0, -1)}A`;
		expect(
			await session.valid(
				requestWith(cookieOf('__Host-my-app_operator', flipped)),
				NOW,
			),
		).toBe(false);
	});

	test('a MAC of the wrong length', async () => {
		const session = make();
		const value = cookieValue(await session.commit(NOW));
		for (const bad of [
			value.slice(0, -1),
			`${value}A`,
			value.slice(0, value.lastIndexOf('.') + 1),
		]) {
			expect(
				await session.valid(
					requestWith(cookieOf('__Host-my-app_operator', bad)),
					NOW,
				),
			).toBe(false);
		}
	});

	test('a longer expiry under the old MAC', async () => {
		const session = make();
		const [, nonce, mac] = cookieValue(await session.commit(NOW)).split('.');
		const forged = `${NOW + 999_999_999}.${nonce}.${mac}`;
		expect(
			await session.valid(
				requestWith(cookieOf('__Host-my-app_operator', forged)),
				NOW,
			),
		).toBe(false);
	});

	test.each(['abc', '', '12abc', '-5', '1e9', '1.5', ' 12'])(
		'a non-numeric expiry %p, even correctly signed',
		async (expiry) => {
			const session = make();
			const nonce = 'n'.repeat(22);
			const mac = new Bun.CryptoHasher('sha256', SECRET)
				.update(`${expiry}.${nonce}`)
				.digest('base64url');
			const value = `${expiry}.${nonce}.${mac}`;
			expect(
				await session.valid(
					requestWith(cookieOf('__Host-my-app_operator', value)),
					NOW,
				),
			).toBe(false);
		},
	);

	test.each(['', 'x', 'a.b', 'a.b.c.d'])(
		'malformed value %p',
		async (value) => {
			expect(
				await make().valid(
					requestWith(cookieOf('__Host-my-app_operator', value)),
					NOW,
				),
			).toBe(false);
		},
	);

	test('a cookie of the other name is ignored', async () => {
		const session = make();
		const header = pair(await session.commit(NOW)).replace('__Host-', '');
		expect(await session.valid(requestWith(header), NOW)).toBe(false);
	});

	test('now defaults to the clock', async () => {
		const session = make();
		expect(await session.valid(requestWith(pair(await session.commit())))).toBe(
			true,
		);
	});
});

describe('options', async () => {
	test.each([
		['secret', ''],
		['secret', 'short'],
		['name', 'bad name'],
		['name', '__Host-x'],
		['maxAge', 0],
		['maxAge', 1.5],
		['maxAge', Number.NaN],
	])('%s %p throws a TypeError', (key, value) => {
		expect(() => make({ [key]: value })).toThrow(TypeError);
	});
});
