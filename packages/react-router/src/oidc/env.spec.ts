import { describe, expect, test } from 'bun:test';
import { OidcEnvError, oidcFromEnv } from './env';

const SECRET = 's'.repeat(40);
const base = {
	OIDC_ISSUER: 'https://id.test',
	OIDC_CLIENT_ID: 'app',
	OIDC_REDIRECT_URI: 'https://app.test/auth/callback',
	OIDC_SESSION_SECRET_FILE: '/run/secrets/session',
};
const files: Record<string, string> = {
	'/run/secrets/session': `${SECRET}\n`,
	'/run/secrets/client': 'client-secret\n',
};
const readFile = async (path: string) => {
	const content = files[path];
	if (content === undefined) throw new Error('ENOENT');
	return content;
};

const problemsOf = async (env: Record<string, string>) => {
	try {
		await oidcFromEnv({ env, readFile });
	} catch (error) {
		expect(error).toBeInstanceOf(OidcEnvError);
		return (error as OidcEnvError).problems;
	}
	throw new Error('did not throw');
};

describe('oidcFromEnv', () => {
	test('reads the settings, the secrets from files without their newline', async () => {
		const options = await oidcFromEnv({
			env: {
				...base,
				OIDC_CLIENT_SECRET_FILE: '/run/secrets/client',
				OIDC_COOKIE_NAME: 'my_oidc',
				OIDC_POST_LOGOUT_REDIRECT_URI: 'https://app.test/',
			},
			readFile,
		});
		expect(options).toEqual({
			issuer: 'https://id.test',
			clientId: 'app',
			clientSecret: 'client-secret',
			redirectUri: 'https://app.test/auth/callback',
			secret: SECRET,
			name: 'my_oidc',
			secure: true,
			postLogoutRedirectUri: 'https://app.test/',
		});
	});

	test('a public client has no secret; secure can be turned off; the prefix is free', async () => {
		const options = await oidcFromEnv({
			prefix: 'SSO',
			env: {
				SSO_ISSUER: 'http://localhost:8080',
				SSO_CLIENT_ID: 'app',
				SSO_REDIRECT_URI: 'http://localhost:3000/cb',
				SSO_SESSION_SECRET: SECRET,
				SSO_SECURE: 'false',
			},
			readFile,
		});
		expect(options.clientSecret).toBeUndefined();
		expect(options.secure).toBe(false);
		expect(options.name).toBe('oidc');
	});

	test('lists every missing variable at once', async () => {
		expect(await problemsOf({})).toEqual([
			'OIDC_ISSUER is not set.',
			'OIDC_CLIENT_ID is not set.',
			'OIDC_REDIRECT_URI is not set.',
			'OIDC_SESSION_SECRET_FILE (or OIDC_SESSION_SECRET) is not set.',
		]);
	});

	test('refuses a malformed value, a short or unreadable secret and a doubled source, without echoing a secret', async () => {
		const problems = await problemsOf({
			...base,
			OIDC_ISSUER: 'http://id.example.com',
			OIDC_REDIRECT_URI: 'not a url',
			OIDC_SESSION_SECRET_FILE: '/run/secrets/missing',
			OIDC_CLIENT_SECRET: 'abc',
			OIDC_CLIENT_SECRET_FILE: '/run/secrets/client',
			OIDC_SECURE: 'maybe',
		});
		expect(problems).toEqual([
			'OIDC_ISSUER must be an https: URL.',
			'Set OIDC_CLIENT_SECRET or OIDC_CLIENT_SECRET_FILE, not both.',
			'OIDC_REDIRECT_URI is not an absolute URL.',
			'OIDC_SESSION_SECRET_FILE names a file that cannot be read (/run/secrets/missing).',
			'OIDC_SECURE must be true or false.',
		]);
		const short = await problemsOf({
			...base,
			OIDC_SESSION_SECRET_FILE: '',
			OIDC_SESSION_SECRET: 'tooshort',
		});
		expect(short).toEqual([
			'The session secret must be 32 characters or more (OIDC_SESSION_SECRET).',
		]);
		expect(short.join()).not.toContain('tooshort');
	});
});
