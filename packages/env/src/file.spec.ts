import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import {
	chmodSync,
	mkdtempSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { defineEnv } from './define';
import type { EnvError } from './error';

let dir: string;
beforeAll(() => {
	dir = mkdtempSync(join(tmpdir(), 'alxia-env-file-'));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function secretFile(name: string, content: string, mode = 0o600): string {
	const path = join(dir, name);
	writeFileSync(path, content);
	chmodSync(path, mode);
	return path;
}

function failure(run: () => unknown): EnvError {
	try {
		run();
	} catch (error) {
		return error as EnvError;
	}
	throw new Error('expected an EnvError');
}

const shape = {
	API_KEY: z.string().min(1),
	PORT: z.coerce.number().default(3000),
};

describe('defineEnv fromFile', () => {
	test('reads API_KEY from API_KEY_FILE, trimmed', () => {
		const path = secretFile('ok', '  sk-live-123\n');
		const env = defineEnv(shape, {
			source: { API_KEY_FILE: path },
			fromFile: ['API_KEY'],
			secret: ['API_KEY'],
		});
		expect(env.API_KEY).toBe('sk-live-123');
		expect(JSON.stringify(env)).not.toContain('sk-live-123');
	});

	test('follows a symlink, as container secrets are', () => {
		const target = secretFile('target', 'abc');
		const link = join(dir, 'link');
		symlinkSync(target, link);
		const env = defineEnv(shape, {
			source: { API_KEY_FILE: link },
			fromFile: ['API_KEY'],
		});
		expect(env.API_KEY).toBe('abc');
	});

	test('the variable itself still works, and _FILE is ignored unless opted in', () => {
		expect(
			defineEnv(shape, { source: { API_KEY: 'plain' }, fromFile: ['API_KEY'] })
				.API_KEY,
		).toBe('plain');
		const error = failure(() =>
			defineEnv(shape, { source: { API_KEY_FILE: secretFile('x', 'v') } }),
		);
		expect(error.issues[0]?.path).toBe('API_KEY');
	});

	test('an empty API_KEY_FILE counts as unset', () => {
		const env = defineEnv(shape, {
			source: { API_KEY: 'plain', API_KEY_FILE: '' },
			fromFile: ['API_KEY'],
		});
		expect(env.API_KEY).toBe('plain');
	});

	test('both API_KEY and API_KEY_FILE is an error', () => {
		const error = failure(() =>
			defineEnv(shape, {
				source: { API_KEY: 'plain', API_KEY_FILE: secretFile('both', 'v') },
				fromFile: ['API_KEY'],
			}),
		);
		expect(error.issues).toHaveLength(1);
		expect(error.issues[0]?.path).toBe('API_KEY');
		expect(error.message).toContain('API_KEY and API_KEY_FILE are both set');
		expect(error.message).not.toContain('plain');
	});

	test('refuses a file readable by group or others', () => {
		for (const mode of [0o640, 0o604, 0o644]) {
			const path = secretFile(`mode-${mode.toString(8)}`, 'sk-live-123', mode);
			const error = failure(() =>
				defineEnv(shape, {
					source: { API_KEY_FILE: path },
					fromFile: ['API_KEY'],
				}),
			);
			expect(error.issues[0]?.path).toBe('API_KEY');
			expect(error.message).toContain(
				'API_KEY_FILE is readable by group or others',
			);
			expect(error.message).not.toContain('sk-live-123');
		}
	});

	test('refuses an empty file and an inner-whitespace value, never printing it', () => {
		const empty = failure(() =>
			defineEnv(shape, {
				source: { API_KEY_FILE: secretFile('empty', ' \n') },
				fromFile: ['API_KEY'],
			}),
		);
		expect(empty.message).toContain('API_KEY_FILE holds no single value');
		const inner = failure(() =>
			defineEnv(shape, {
				source: { API_KEY_FILE: secretFile('inner', 'sk live\n') },
				fromFile: ['API_KEY'],
			}),
		);
		expect(inner.message).toContain('API_KEY_FILE holds no single value');
		expect(inner.message).not.toContain('sk live');
	});

	test('an unreadable path names the variable, not the system error', () => {
		const error = failure(() =>
			defineEnv(shape, {
				source: { API_KEY_FILE: join(dir, 'missing') },
				fromFile: ['API_KEY'],
			}),
		);
		expect(error.message).toContain('API_KEY_FILE cannot be read');
	});

	test('a value from a file is still checked by its schema, and hidden when secret', () => {
		const error = failure(() =>
			defineEnv(
				{ TOKEN: z.string().min(20) },
				{
					source: { TOKEN_FILE: secretFile('short', 'short-secret') },
					fromFile: ['TOKEN'],
					secret: ['TOKEN'],
				},
			),
		);
		expect(error.message).not.toContain('short-secret');
	});

	test('reports every variable at once', () => {
		const error = failure(() =>
			defineEnv(
				{ A: z.string(), B: z.string() },
				{
					source: { A_FILE: join(dir, 'nope'), B_FILE: join(dir, 'nope2') },
					fromFile: ['A', 'B'],
				},
			),
		);
		expect(error.issues.map((issue) => issue.path)).toEqual(['A', 'B']);
	});

	test('fromFile names only variables of the shape', () => {
		// @ts-expect-error NOPE is not in the shape
		defineEnv(shape, { source: { API_KEY: 'a' }, fromFile: ['NOPE'] });
	});

	describe('fileOnly', () => {
		test('reads the value from its file, with no fromFile needed', () => {
			const path = secretFile('only-ok', 'sk-1');
			const env = defineEnv(shape, {
				source: { API_KEY_FILE: path },
				fileOnly: ['API_KEY'],
				secret: ['API_KEY'],
			});
			expect(env.API_KEY).toBe('sk-1');
		});

		test('refuses the plain variable, naming it and never its value', () => {
			const error = failure(() =>
				defineEnv(shape, {
					source: { API_KEY: 'plain-secret-value' },
					fileOnly: ['API_KEY'],
					secret: ['API_KEY'],
				}),
			);
			expect(error.issues).toHaveLength(1);
			expect(error.issues[0]?.path).toBe('API_KEY');
			expect(error.issues[0]?.message).toContain('API_KEY_FILE');
			expect(error.message).not.toContain('plain-secret-value');
		});

		test('refuses the plain variable even when the file is set too', () => {
			const path = secretFile('only-both', 'sk-1');
			const error = failure(() =>
				defineEnv(shape, {
					source: { API_KEY: 'x', API_KEY_FILE: path },
					fileOnly: ['API_KEY'],
				}),
			);
			expect(error.issues[0]?.path).toBe('API_KEY');
		});

		test('reports the _FILE name when it is missing', () => {
			const error = failure(() =>
				defineEnv(shape, { source: {}, fileOnly: ['API_KEY'] }),
			);
			expect(error.issues.map((issue) => issue.path)).toEqual(['API_KEY_FILE']);
		});

		test('an optional variable may have no file', () => {
			const env = defineEnv(
				{ TOKEN: z.string().optional() },
				{ source: {}, fileOnly: ['TOKEN'] },
			);
			expect(env.TOKEN).toBeUndefined();
		});

		test('other variables are unaffected', () => {
			const path = secretFile('only-other', 'sk-1');
			const env = defineEnv(shape, {
				source: { API_KEY_FILE: path, PORT: '8080' },
				fileOnly: ['API_KEY'],
			});
			expect(env.PORT).toBe(8080);
		});

		test('names only variables of the shape', () => {
			// @ts-expect-error NOPE is not in the shape
			defineEnv(shape, { source: { API_KEY: 'a' }, fileOnly: ['NOPE'] });
		});
	});
});
