import { describe, expect, test } from 'bun:test';
import { get, setup } from '../../test/clavix/setup';
import { cookiesOf } from '../../test/oidc/fake-issuer';
import { clavixStepUpUrl } from './step-up';

const STEP_UP = { acrValues: ['urn:clavix:acr:mfa', 'phr'] };

const start = async (s: ReturnType<typeof setup>, path: string) => {
	const response = await s.clavix.routes.start.loader({ request: get(path) });
	const pushed = s.issuer.state.pushed.at(-1) as URLSearchParams;
	s.issuer.state.nonce = pushed.get('nonce') as string;
	return { response, pushed, challenge: cookiesOf(response) };
};

const callback = (
	s: ReturnType<typeof setup>,
	pushed: URLSearchParams,
	cookie: string,
) =>
	s.clavix.routes.callback.loader({
		request: get(
			`/auth/clavix/callback?code=abc&state=${pushed.get('state')}`,
			{
				headers: { cookie },
			},
		),
	});

describe('the step-up on the start route', () => {
	test('forwards acr_values and prompt=login in the pushed request', async () => {
		const s = setup({}, { stepUp: { ...STEP_UP, prompt: 'login' } });
		const { pushed } = await start(s, '/auth/clavix?step-up=1&next=/billing');
		expect(pushed.get('acr_values')).toBe('urn:clavix:acr:mfa phr');
		expect(pushed.get('prompt')).toBe('login');
	});

	test('prompt=login comes from the URL when the app does not force it', async () => {
		const s = setup({}, { stepUp: STEP_UP });
		const plain = await start(s, '/auth/clavix?step-up=1');
		expect(plain.pushed.get('acr_values')).toBe('urn:clavix:acr:mfa phr');
		expect(plain.pushed.get('prompt')).toBeNull();
		const asked = await start(s, '/auth/clavix?step-up=1&prompt=login');
		expect(asked.pushed.get('prompt')).toBe('login');
		const other = await start(s, '/auth/clavix?step-up=1&prompt=none');
		expect(other.pushed.get('prompt')).toBeNull();
	});

	test('without the flag, or without the option, nothing changes', async () => {
		const s = setup({}, { stepUp: STEP_UP });
		const noFlag = await start(s, '/auth/clavix?prompt=login&acr_values=evil');
		expect(noFlag.pushed.get('acr_values')).toBeNull();
		expect(noFlag.pushed.get('prompt')).toBeNull();
		const bare = setup();
		const ignored = await start(
			bare,
			'/auth/clavix?step-up=1&prompt=login&acr_values=evil',
		);
		expect(ignored.pushed.get('acr_values')).toBeNull();
		expect(ignored.pushed.get('prompt')).toBeNull();
	});

	test('a plain sign-in still completes when nothing was requested', async () => {
		const s = setup({}, { stepUp: STEP_UP });
		const { pushed, challenge } = await start(s, '/auth/clavix?next=/orders');
		const done = await callback(s, pushed, challenge);
		expect(done.headers.get('location')).toBe('/orders');
	});

	test('the callback accepts an id token whose acr is one of the requested values', async () => {
		for (const acr of ['urn:clavix:acr:mfa', 'phr']) {
			const s = setup({}, { stepUp: STEP_UP });
			s.issuer.state.claims = { acr };
			const { pushed, challenge } = await start(
				s,
				'/auth/clavix?step-up=1&next=/billing',
			);
			const done = await callback(s, pushed, challenge);
			expect(done.headers.get('location')).toBe('/billing');
			expect(cookiesOf(done)).toContain('__Host-clavix=');
		}
	});

	test('the callback refuses another acr, or none, and sets no session', async () => {
		for (const claims of [{ acr: 'urn:clavix:acr:pwd' }, {}]) {
			const s = setup({}, { stepUp: STEP_UP });
			s.issuer.state.claims = claims;
			const { pushed, challenge } = await start(s, '/auth/clavix?step-up=1');
			const done = await callback(s, pushed, challenge);
			expect(done.headers.get('location')).toStartWith('/sign-in?');
			expect(done.headers.getSetCookie().join(';')).not.toContain(
				'__Host-clavix=a',
			);
			expect(
				await s.clavix.hasSession(
					get('/', { headers: { cookie: cookiesOf(done) } }),
				),
			).toBe(false);
		}
	});
});

describe('clavixStepUpUrl', () => {
	test('builds the start URL with a safe next', () => {
		expect(clavixStepUpUrl('/billing?tab=cards')).toBe(
			'/auth/clavix?step-up=1&next=%2Fbilling%3Ftab%3Dcards',
		);
		expect(clavixStepUpUrl('//evil.test')).toBe(
			'/auth/clavix?step-up=1&next=%2F',
		);
		expect(clavixStepUpUrl(null, { prompt: true, start: '/go' })).toBe(
			'/go?step-up=1&prompt=login&next=%2F',
		);
	});

	test('the routes build it on their own start path', () => {
		const s = setup({}, { paths: { start: '/auth/id' } });
		expect(s.clavix.stepUpUrl('/x')).toBe('/auth/id?step-up=1&next=%2Fx');
	});
});

test('safeNext is exported from the clavix subpath', async () => {
	const { safeNext } = await import('./index');
	expect(safeNext('/a?b=1')).toBe('/a?b=1');
	expect(safeNext('//evil.test')).toBe('/');
});
