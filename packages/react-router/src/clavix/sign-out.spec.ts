import { describe, expect, test } from 'bun:test';
import { get, setup, signIn } from '../../test/clavix/setup';
import { APP, ISSUER } from '../../test/oidc/fake-issuer';

const NAME = '__Host-clavix_signed_out';

/** The sign-out action's answer to what a page posts. */
async function signOut(
	s: ReturnType<typeof setup>,
	body?: string,
	type = 'application/json',
) {
	const { cookie } = await signIn(s);
	return s.clavix.routes.signOut.action({
		request: get('/sign-out', {
			method: 'POST',
			headers: {
				cookie,
				origin: APP,
				...(body === undefined ? {} : { 'content-type': type }),
			},
			...(body === undefined ? {} : { body }),
		}),
	});
}

const signedOutCookie = (response: Response) =>
	response.headers
		.getSetCookie()
		.find((line) => line.startsWith(`${NAME}=`)) as string;

/** Where the sign-in loader sends a visitor holding `cookie`. */
async function landed(
	s: ReturnType<typeof setup>,
	cookie: string,
	path = '/sign-in',
) {
	const response = (await s.clavix
		.landing(get(path, { headers: { cookie } }))
		.then(
			() => undefined,
			(error: unknown) => error,
		)) as Response;
	return {
		location: response.headers.get('location'),
		cookies: response.headers.getSetCookie(),
	};
}

describe('sign-out with a next', () => {
	test('the full hop: posted, carried over the provider, on the page and its start link', async () => {
		const s = setup();
		const next = '/invitations/42?from=mail#top';
		const response = await signOut(s, JSON.stringify({ next }));
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/logout`);
		const set = signedOutCookie(response);
		expect(set).toBe(
			`${NAME}=${encodeURIComponent(next)}; Max-Age=120; Path=/; HttpOnly; Secure; SameSite=Lax`,
		);
		const back = await landed(s, set.split(';')[0] as string);
		expect(back.location).toBe(
			`/sign-in?signed-out=1&next=${encodeURIComponent(next)}`,
		);
		expect(back.cookies.join('\n')).toContain(`${NAME}=; Max-Age=0`);
		const page = await s.clavix.landing(get(back.location as string));
		expect(page.notice).toEqual({ kind: 'signed-out' });
		expect(page.startHref).toBe(
			`/auth/clavix?next=${encodeURIComponent(next)}`,
		);
	});

	test('a next in the URL wins over the cookie', async () => {
		const s = setup();
		const back = await landed(
			s,
			`${NAME}=${encodeURIComponent('/from-cookie')}`,
			'/sign-in?next=/from-url',
		);
		expect(back.location).toBe('/sign-in?signed-out=1&next=%2Ffrom-url');
	});

	test.each([
		['no body', undefined],
		['no next', '{}'],
		['the home page', '{"next":"/"}'],
		['another host', '{"next":"//evil.test/x"}'],
		['a backslash host', '{"next":"/\\\\evil.test"}'],
		['an absolute URL', '{"next":"https://evil.test"}'],
		['a header injection', '{"next":"/a\\r\\nSet-Cookie: x=1"}'],
		['not a string', '{"next":["/a"]}'],
		['not an object', 'null'],
		['not JSON', '{'],
		['too long', JSON.stringify({ next: `/${'a'.repeat(2000)}` })],
		[
			'too long for a cookie once encoded',
			JSON.stringify({ next: `/${'&'.repeat(1500)}` }),
		],
	])(
		'%s: the cookie says only that the visitor signed out',
		async (_, body) => {
			const s = setup();
			const set = signedOutCookie(await signOut(s, body));
			expect(set).toStartWith(`${NAME}=1; Max-Age=120`);
			const back = await landed(s, `${NAME}=1`);
			expect(back.location).toBe('/sign-in?signed-out=1');
		},
	);

	test('a cookie cannot inject attributes: the value is encoded', async () => {
		const s = setup();
		const set = signedOutCookie(
			await signOut(s, '{"next":"/a;Domain=evil.test"}'),
		);
		expect(set).toStartWith(`${NAME}=%2Fa%3BDomain%3Devil.test; Max-Age=120`);
	});

	test('only a JSON body is read', async () => {
		const s = setup();
		const response = await signOut(s, '{"next":"/a"}', 'text/plain');
		expect(signedOutCookie(response)).toStartWith(`${NAME}=1;`);
	});

	test('a tampered cookie is checked again, and an unknown value is ignored', async () => {
		const s = setup();
		const unsafe = await landed(
			s,
			`${NAME}=${encodeURIComponent('//evil.test')}`,
		);
		expect(unsafe.location).toBe('/sign-in?signed-out=1');
		const unknown = await landed(s, `${NAME}=yes`);
		expect(unknown.location).toBe('/auth/clavix');
	});

	test('a cross-site sign-out is refused before its body is read', async () => {
		const { clavix } = setup();
		const request = get('/sign-out', {
			method: 'POST',
			headers: {
				origin: 'https://evil.test',
				'content-type': 'application/json',
			},
			body: '{"next":"/a"}',
		});
		await expect(
			clavix.routes.signOut.action({ request }),
		).rejects.toBeDefined();
		expect(request.bodyUsed).toBe(false);
	});
});
