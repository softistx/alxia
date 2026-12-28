import { describe, expect, test } from 'bun:test';
import { APP } from '../../test/oidc/fake-issuer';
import { open, relyingParty, thrown } from '../../test/oidc/relying-party';

/** Where `requireOidcUser` sends a visitor with no session who asked for `url`. */
async function signInFor(url: string): Promise<URL> {
	const oidc = relyingParty(open());
	const answer = (await thrown(
		oidc.requireOidcUser(new Request(url)),
	)) as Response;
	return new URL(answer.headers.get('location') as string, APP);
}

const nextFor = async (path: string) =>
	(await signInFor(`${APP}${path}`)).searchParams.get('next');

describe('requireOidcUser: next', () => {
	test("names the page of a client navigation, not single fetch's data request", async () => {
		expect(await nextFor('/reports.data?tab=all&_routes=root')).toBe(
			'/reports?tab=all',
		);
	});

	test('keeps the path and the search of a document request', async () => {
		expect(await nextFor('/reports?tab=all')).toBe('/reports?tab=all');
	});

	test("names the home page for the root's data request", async () => {
		expect(await nextFor('/_.data?_routes=root')).toBe('/');
	});

	test('never leads off the origin for a path starting with //', async () => {
		for (const path of ['//evil.test/x', '//evil.test/x.data?_routes=root']) {
			const target = await signInFor(`${APP}${path}`);
			expect(target.origin).toBe(APP);
			expect(target.searchParams.get('next')).toBe('/evil.test/x');
		}
	});
});
