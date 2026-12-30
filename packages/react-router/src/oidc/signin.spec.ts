import { describe, expect, test } from 'bun:test';
import { APP, ISSUER } from '../../test/oidc/fake-issuer';
import { open, relyingParty, startSignIn } from '../../test/oidc/relying-party';

describe('oidc sign-in', () => {
	test('redirects to the authorization endpoint with PKCE S256, state and nonce in a __Host- cookie', async () => {
		const issuer = open();
		const oidc = relyingParty(issuer, { scopes: ['email'] });
		const { start, target } = await startSignIn(oidc, issuer);
		expect(start.status).toBe(302);
		expect(target.origin + target.pathname).toBe(`${ISSUER}/authorize`);
		const q = target.searchParams;
		expect(q.get('response_type')).toBe('code');
		expect(q.get('client_id')).toBe('app');
		expect(q.get('redirect_uri')).toBe(`${APP}/auth/callback`);
		expect(q.get('scope')).toBe('openid email');
		expect(q.get('code_challenge_method')).toBe('S256');
		expect(q.get('code_challenge')).toMatch(/^[\w-]{43}$/);
		expect(q.get('state')?.length).toBeGreaterThan(30);
		const cookie = start.headers.getSetCookie()[0] as string;
		expect(cookie).toMatch(/^__Host-app_oidc_flow_[0-9a-f]{16}=/);
		expect(cookie).toMatch(/HttpOnly/);
		expect(cookie).toMatch(/Secure/);
		expect(cookie).toMatch(/Path=\//);
		expect(cookie).toMatch(/SameSite=Lax/);
		expect(cookie).not.toContain('Domain');
		// The verifier never travels in the URL.
		expect(target.toString()).not.toContain('code_verifier');
	});
});
