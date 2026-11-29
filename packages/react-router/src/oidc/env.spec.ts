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
const modes: Record<string, number> = {};
const statFile = async (path: string) => ({ mode: modes[path] ?? 0o100600 });
const readFile = async (path: string) => {
	const content = files[path];
	if (content === undefined) throw new Error('ENOENT');
	return content;
};

const problemsOf = async (env: Record<string, string>) => {
	try {
		await oidcFromEnv({ env, readFile, statFile });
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
			statFile,
		});
		expect(options).toEqual({
			issuer: 'https://id.test',
			clientId: 'app',
			clientSecret: 'client-secret',
			redirectUri: 'https://app.test/auth/callback',
			secret: SECRET,
			name: 'my_oidc',
			postLogoutRedirectUri: 'https://app.test/',
		});
	});

	test('a public client has no secret; the prefix is free; http is for loopback', async () => {
		const options = await oidcFromEnv({
			prefix: 'SSO',
			env: {
				SSO_ISSUER: 'http://localhost:8080',
				SSO_CLIENT_ID: 'app',
				SSO_REDIRECT_URI: 'http://localhost:3000/cb',
				SSO_SESSION_SECRET: SECRET,
			},
			readFile,
			statFile,
		});
		expect(options.clientSecret).toBeUndefined();
		expect('secure' in options).toBe(false);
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
			OIDC_POST_LOGOUT_REDIRECT_URI: 'http://app.example.com/',
			OIDC_SESSION_SECRET_FILE: '/run/secrets/missing',
			OIDC_CLIENT_SECRET: 'abc',
			OIDC_CLIENT_SECRET_FILE: '/run/secrets/client',
		});
		expect(problems).toEqual([
			'OIDC_ISSUER must be an https: URL.',
			'Set OIDC_CLIENT_SECRET or OIDC_CLIENT_SECRET_FILE, not both.',
			'OIDC_REDIRECT_URI is not an absolute URL.',
			'OIDC_POST_LOGOUT_REDIRECT_URI must be an https: URL.',
			'OIDC_SESSION_SECRET_FILE names a file that cannot be read: check the path and its permissions.',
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
		const fromFile = await problemsOf({
			...base,
			OIDC_SESSION_SECRET_FILE: '/run/secrets/client',
		});
		expect(fromFile).toEqual([
			'The session secret must be 32 characters or more (OIDC_SESSION_SECRET_FILE).',
		]);
	});

	test('refuses a redirect address over http outside loopback, and an empty file', async () => {
		files['/run/secrets/empty'] = '\n';
		expect(
			await problemsOf({
				...base,
				OIDC_REDIRECT_URI: 'http://app.example.com/cb',
				OIDC_CLIENT_SECRET_FILE: '/run/secrets/empty',
			}),
		).toEqual([
			'OIDC_CLIENT_SECRET_FILE names an empty file.',
			'OIDC_REDIRECT_URI must be an https: URL.',
		]);
	});

	test('refuses a secret file that group or others can read, and never reads it', async () => {
		modes['/run/secrets/client'] = 0o100644;
		const problems = await problemsOf({
			...base,
			OIDC_CLIENT_SECRET_FILE: '/run/secrets/client',
		});
		delete modes['/run/secrets/client'];
		expect(problems).toEqual([
			'OIDC_CLIENT_SECRET_FILE names a file readable by group or others (mode 644); restrict it to its owner, such as chmod 600.',
		]);
	});

	test('refuses a value with whitespace inside, and never prints a path', async () => {
		files['/run/secrets/two'] = 'one two\n';
		const problems = await problemsOf({
			...base,
			OIDC_CLIENT_SECRET_FILE: '/run/secrets/two',
			OIDC_SESSION_SECRET_FILE: '/run/secrets/gone',
		});
		expect(problems).toEqual([
			'OIDC_CLIENT_SECRET_FILE names a file with whitespace inside: it must hold one value.',
			'OIDC_SESSION_SECRET_FILE names a file that cannot be read: check the path and its permissions.',
		]);
		expect(problems.join()).not.toContain('/run/secrets');
	});

	test('http is allowed on every loopback host', async () => {
		for (const host of ['localhost', '127.0.0.1', '[::1]']) {
			const options = await oidcFromEnv({
				env: {
					...base,
					OIDC_ISSUER: `http://${host}:8080`,
					OIDC_REDIRECT_URI: `http://${host}:3000/cb`,
				},
				readFile,
				statFile,
			});
			expect(options.issuer).toBe(`http://${host}:8080`);
		}
	});

	test('refuses a look-alike of loopback', async () => {
		for (const host of ['localhost.evil.com', '127.0.0.1.evil.com']) {
			expect(
				await problemsOf({ ...base, OIDC_ISSUER: `http://${host}` }),
			).toEqual(['OIDC_ISSUER must be an https: URL.']);
		}
	});

	test('trims the content of a file and of a variable', async () => {
		files['/run/secrets/spaced'] = `  ${SECRET} \r\n`;
		const options = await oidcFromEnv({
			env: { ...base, OIDC_SESSION_SECRET_FILE: '/run/secrets/spaced' },
			readFile,
			statFile,
		});
		expect(options.secret).toBe(SECRET);
	});
});
