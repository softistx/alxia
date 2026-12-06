import { afterAll, beforeAll, describe, expect, spyOn, test } from 'bun:test';
import {
	chmodSync,
	mkdirSync,
	mkdtempSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ClavixEnvError, clavixEnv, clavixEnvShape } from './env';

let dir = '';
let secret = '';
let empty = '';
let blank = '';
let folder = '';
let wideOpen = '';

beforeAll(() => {
	dir = mkdtempSync(join(tmpdir(), 'clavix-env-'));
	secret = join(dir, 'secret');
	empty = join(dir, 'empty');
	blank = join(dir, 'blank');
	folder = join(dir, 'folder');
	writeFileSync(secret, 'whsec_x\n', { mode: 0o600 });
	wideOpen = join(dir, 'wide');
	writeFileSync(wideOpen, 'whsec_x\n', { mode: 0o644 });
	chmodSync(wideOpen, 0o644);
	writeFileSync(empty, '', { mode: 0o600 });
	writeFileSync(blank, ' \n', { mode: 0o600 });
	mkdirSync(folder);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const resource = {
	CLAVIX_ISSUER: 'https://acme.clavix.example',
	CLAVIX_AUDIENCE: 'https://api.example.com',
	CLAVIX_API_ORIGIN: 'https://api.example.com',
};

const issues = (source: Record<string, string>, resourceMode = false) => {
	try {
		clavixEnv({ source, resource: resourceMode as true });
	} catch (error) {
		expect(error).toBeInstanceOf(ClavixEnvError);
		return (error as ClavixEnvError).issues;
	}
	throw new Error('clavixEnv() did not throw');
};

describe('clavixEnv()', () => {
	test('nothing set is fine, and every field is undefined', () => {
		const env = clavixEnv({ source: {} });
		expect(Object.values(env).every((value) => value === undefined)).toBe(true);
	});

	test('reads the resource server settings', () => {
		const env = clavixEnv({
			source: { ...resource, CLAVIX_SCOPE: 'api' },
			resource: true,
		});
		expect(env.issuer).toBe('https://acme.clavix.example');
		expect(env.audience).toBe('https://api.example.com');
		expect(env.origin).toBe('https://api.example.com');
		expect(env.scope).toBe('api');
	});

	test('an empty variable counts as unset', () => {
		const env = clavixEnv({ source: { CLAVIX_ISSUER: '', CLAVIX_SCOPE: '' } });
		expect(env.issuer).toBeUndefined();
		expect(env.scope).toBeUndefined();
	});

	test('resource mode names every missing variable', () => {
		expect(issues({}, true).map((issue) => issue.name)).toEqual([
			'CLAVIX_ISSUER',
			'CLAVIX_AUDIENCE',
			'CLAVIX_API_ORIGIN',
		]);
	});

	test('the issuer is an http(s) URL, https in production', () => {
		expect(
			issues({ ...resource, CLAVIX_ISSUER: 'ftp://acme.clavix.example' }, true),
		).toEqual([expect.objectContaining({ name: 'CLAVIX_ISSUER' })]);
	});

	test('the origin has no path, and is https in production', () => {
		expect(
			issues({ ...resource, CLAVIX_API_ORIGIN: 'https://api.example.com/v1' }),
		).toEqual([expect.objectContaining({ name: 'CLAVIX_API_ORIGIN' })]);
		const plain = { ...resource, CLAVIX_API_ORIGIN: 'http://localhost:3000' };
		expect(clavixEnv({ source: plain }).origin).toBe('http://localhost:3000');
		expect(() => clavixEnv({ source: plain, production: true })).toThrow(
			/CLAVIX_API_ORIGIN/,
		);
		expect(() =>
			clavixEnv({ source: { ...plain, NODE_ENV: 'production' } }),
		).toThrow(/CLAVIX_API_ORIGIN/);
	});

	test('a secret path that is a directory is refused by name', () => {
		const found = issues({
			CLAVIX_ISSUER: resource.CLAVIX_ISSUER,
			CLAVIX_CLIENT_ID: 'web',
			CLAVIX_CLIENT_SECRET_FILE: folder,
		});
		expect(found).toEqual([
			{
				name: 'CLAVIX_CLIENT_SECRET_FILE',
				message: 'CLAVIX_CLIENT_SECRET_FILE points at a directory, not a file',
			},
		]);
	});

	test('an empty or blank client or machine secret file is refused by name', () => {
		for (const path of [empty, blank]) {
			expect(
				issues({
					CLAVIX_ISSUER: resource.CLAVIX_ISSUER,
					CLAVIX_CLIENT_ID: 'web',
					CLAVIX_CLIENT_SECRET_FILE: path,
				}),
			).toEqual([
				{
					name: 'CLAVIX_CLIENT_SECRET_FILE',
					message: 'CLAVIX_CLIENT_SECRET_FILE points at an empty file',
				},
			]);
		}
	});

	test('an empty or blank webhook secret file means webhooks off, with one warning', () => {
		const warn = spyOn(console, 'warn').mockImplementation(() => {});
		try {
			for (const path of [empty, blank]) {
				warn.mockClear();
				const env = clavixEnv({
					source: { CLAVIX_WEBHOOK_SECRET_FILE: path },
				});
				expect(env.webhookSecretFile).toBeUndefined();
				expect(warn).toHaveBeenCalledTimes(1);
				const message = String(warn.mock.calls[0]?.[0]);
				expect(message).toContain('CLAVIX_WEBHOOK_SECRET_FILE');
				expect(message).toContain(path);
			}
		} finally {
			warn.mockRestore();
		}
	});

	test('a missing webhook secret file is still refused', () => {
		const [found] = issues({
			CLAVIX_WEBHOOK_SECRET_FILE: join(dir, 'nope'),
		});
		expect(found?.name).toBe('CLAVIX_WEBHOOK_SECRET_FILE');
	});

	test('a secret file readable by group or others is refused by name', () => {
		const [found] = issues({ CLAVIX_WEBHOOK_SECRET_FILE: wideOpen });
		expect(found?.name).toBe('CLAVIX_WEBHOOK_SECRET_FILE');
		expect(found?.message).toContain('readable by group or others');
		expect(found?.message).not.toContain(wideOpen);
	});

	test('an http issuer is accepted outside production only', () => {
		expect(() =>
			clavixEnv({ source: { CLAVIX_ISSUER: 'http://acme.example' } }),
		).toThrow(/CLAVIX_ISSUER/);
		const local = { CLAVIX_ISSUER: 'http://localhost:4000' };
		expect(clavixEnv({ source: local }).issuer).toBe(local.CLAVIX_ISSUER);
		expect(() =>
			clavixEnv({ source: { ...local, NODE_ENV: 'production' } }),
		).toThrow(/CLAVIX_ISSUER/);
	});

	test('a missing secret file is refused by name, without its path', () => {
		const path = join(dir, 'nope');
		const [found] = issues({ CLAVIX_MACHINE_SECRET_FILE: path });
		expect(found?.name).toBe('CLAVIX_MACHINE_SECRET_FILE');
		expect(found?.message).not.toContain(path);
	});

	test('the error lists every refusal and never a value', () => {
		const text = (() => {
			try {
				clavixEnv({
					source: {
						CLAVIX_ISSUER: 'not a url',
						CLAVIX_WEBHOOK_SECRET_FILE: folder,
					},
				});
			} catch (error) {
				return (error as Error).message;
			}
			return '';
		})();
		expect(text).toContain('CLAVIX_ISSUER');
		expect(text).toContain('CLAVIX_WEBHOOK_SECRET_FILE');
		expect(text).not.toContain('not a url');
		expect(text).not.toContain(folder);
	});

	test('a client id without its secret, or the reverse, is refused', () => {
		const base = { CLAVIX_ISSUER: resource.CLAVIX_ISSUER };
		expect(issues({ ...base, CLAVIX_CLIENT_ID: 'web' })[0]?.name).toBe(
			'CLAVIX_CLIENT_SECRET_FILE',
		);
		expect(
			issues({ ...base, CLAVIX_CLIENT_SECRET_FILE: secret })[0]?.name,
		).toBe('CLAVIX_CLIENT_ID');
		expect(
			issues({ ...base, CLAVIX_MACHINE_CLIENT_ID: 'machine' })[0]?.name,
		).toBe('CLAVIX_MACHINE_SECRET_FILE');
	});

	test('a client needs the issuer', () => {
		expect(
			issues({ CLAVIX_CLIENT_ID: 'web', CLAVIX_CLIENT_SECRET_FILE: secret })[0]
				?.name,
		).toBe('CLAVIX_ISSUER');
	});

	test('a complete configuration returns the paths, not the secrets', () => {
		const env = clavixEnv({
			source: {
				...resource,
				CLAVIX_CLIENT_ID: 'web',
				CLAVIX_CLIENT_SECRET_FILE: secret,
				CLAVIX_WEBHOOK_SECRET_FILE: secret,
				CLAVIX_MACHINE_CLIENT_ID: 'machine',
				CLAVIX_MACHINE_SECRET_FILE: secret,
			},
			resource: true,
		});
		expect(env.clientSecretFile).toBe(secret);
		expect(env.webhookSecretFile).toBe(secret);
		expect(JSON.stringify(env)).not.toContain('whsec_x');
	});
});

describe('clavixEnvShape()', () => {
	test('a shape to compose in the app own z.object', async () => {
		const { z } = await import('zod');
		const schema = z.object({ PORT: z.coerce.number(), ...clavixEnvShape() });
		const parsed = schema.parse({ PORT: '3000', CLAVIX_ISSUER: '' });
		expect(parsed.PORT).toBe(3000);
		expect(parsed.CLAVIX_ISSUER).toBeUndefined();
		const refused = schema.safeParse({
			PORT: '1',
			CLAVIX_CLIENT_SECRET_FILE: folder,
		});
		expect(refused.success).toBe(false);
		expect(refused.error?.issues[0]?.path).toEqual([
			'CLAVIX_CLIENT_SECRET_FILE',
		]);
	});
});
