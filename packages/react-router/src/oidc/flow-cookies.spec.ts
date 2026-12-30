import { describe, expect, test } from 'bun:test';
import { APP } from '../../test/oidc/fake-issuer';
import {
	callbackRequest,
	open,
	relyingParty,
	startSignIn,
	thrown,
} from '../../test/oidc/relying-party';
import type { OidcError } from './errors';

type Client = ReturnType<typeof relyingParty>;

/** The browser's cookie jar, as far as these specs need one. */
function jar() {
	const kept = new Map<string, string>();
	return {
		take(headers: Headers) {
			for (const line of headers.getSetCookie()) {
				const [pair = ''] = line.split(';');
				const index = pair.indexOf('=');
				const name = pair.slice(0, index);
				if (/Max-Age=0/.test(line)) kept.delete(name);
				else kept.set(name, pair.slice(index + 1));
			}
		},
		names: () => [...kept.keys()],
		header: () => [...kept].map(([k, v]) => `${k}=${v}`).join('; '),
	};
}

async function tab(oidc: Client, browser: ReturnType<typeof jar>) {
	const start = await oidc.signIn(
		new Request(`${APP}/sign-in`, { headers: { cookie: browser.header() } }),
	);
	browser.take(start.headers);
	const target = new URL(start.headers.get('location') as string);
	return {
		state: target.searchParams.get('state') as string,
		nonce: target.searchParams.get('nonce') as string,
		start,
	};
}

describe('one flow cookie per sign-in', () => {
	test('two tabs sign in one after the other, both succeed', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer);
		const browser = jar();
		const first = await tab(oidc, browser);
		const second = await tab(oidc, browser);
		expect(browser.names()).toHaveLength(2);
		for (const line of second.start.headers.getSetCookie()) {
			expect(line).toStartWith('__Host-app_oidc_flow_');
			expect(line).toMatch(/Path=\/; HttpOnly; Secure; SameSite=Lax$/);
		}
		for (const { state, nonce } of [first, second]) {
			issuer.state.nonce = nonce;
			const done = await oidc.callback(
				callbackRequest(`code=abc&state=${state}`, browser.header()),
			);
			browser.take(done.headers);
			expect(done.status).toBe(302);
		}
		expect(browser.names()).toEqual(['__Host-app_oidc']);
	});

	test('a forged state clears no flow cookie', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer);
		const browser = jar();
		await tab(oidc, browser);
		const error = (await thrown(
			oidc.callback(callbackRequest('code=abc&state=forged', browser.header())),
		)) as OidcError;
		expect(error.code).toBe('state-mismatch');
		expect(error.headers.getSetCookie()).toEqual([]);
		expect(issuer.state.tokenCalls).toHaveLength(0);
	});

	test('a used flow cookie is cleared, and only that one', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer);
		const browser = jar();
		const first = await tab(oidc, browser);
		await tab(oidc, browser);
		const error = (await thrown(
			oidc.callback(
				callbackRequest(
					`error=access_denied&state=${first.state}`,
					browser.header(),
				),
			),
		)) as OidcError;
		browser.take(error.headers);
		expect(error.code).toBe('provider-error');
		expect(browser.names()).toHaveLength(1);
		const again = (await thrown(
			oidc.callback(
				callbackRequest(`code=abc&state=${first.state}`, browser.header()),
			),
		)) as OidcError;
		expect(again.code).toBe('state-mismatch');
	});

	test('at most three are kept: the oldest goes', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer);
		const browser = jar();
		const tabs: Awaited<ReturnType<typeof tab>>[] = [];
		for (let i = 0; i < 5; i += 1) {
			tabs.push(await tab(oidc, browser));
			issuer.state.clock += 1000;
		}
		expect(browser.names()).toHaveLength(3);
		const error = (await thrown(
			oidc.callback(
				callbackRequest(`code=abc&state=${tabs[1]?.state}`, browser.header()),
			),
		)) as OidcError;
		expect(error.code).toBe('state-mismatch');
		issuer.state.nonce = tabs[2]?.nonce as string;
		const done = await oidc.callback(
			callbackRequest(`code=abc&state=${tabs[2]?.state}`, browser.header()),
		);
		expect(done.status).toBe(302);
	});

	test('a flow begun under the single old cookie name still completes', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer);
		const { target, challenge } = await startSignIn(oidc, issuer);
		const legacy = challenge.replace(/_flow_[^=]+=/, '_flow=');
		const done = await oidc.callback(
			callbackRequest(
				`code=abc&state=${target.searchParams.get('state')}`,
				legacy,
			),
		);
		expect(done.status).toBe(302);
		expect(
			done.headers
				.getSetCookie()
				.some((line) => line.startsWith('__Host-app_oidc_flow=;')),
		).toBe(true);
	});
});
