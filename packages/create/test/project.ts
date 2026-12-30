/** What the template specs share: a generated project to run, and its bundle run alone. */
import { afterAll, beforeAll, expect } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { $ } from 'bun';
import type { Auth } from '../src/args';
import { copyTemplate } from '../src/copy';
import { alxiaRanges } from '../src/versions';

/**
 * Writes `template` into `.fixture-<template>` inside the package, so the
 * project resolves `@softistx/alxia*`, Zod and the rest to this workspace's: it
 * typechecks and passes its own spec against them with no install.
 * `scripts/verify-templates.ts` does the same from the packed tarballs,
 * installed. Removed after the file.
 */
export function useFixture(template: string, auth?: Auth): string {
	const dir = join(
		import.meta.dir,
		'..',
		`.fixture-${template}${auth === undefined ? '' : `-${auth}`}`,
	);
	beforeAll(async () => {
		await rm(dir, { recursive: true, force: true });
		const { manifest, packages, files } = await copyTemplate(
			template as never,
			`fixture-${template}`,
			await alxiaRanges(),
			undefined,
			undefined,
			auth,
		);
		for (const [file, content] of Object.entries(files)) {
			await Bun.write(join(dir, file), content);
		}
		for (const [path, m] of Object.entries({
			'package.json': manifest,
			...packages,
		})) {
			await Bun.write(join(dir, path), `${JSON.stringify(m, null, 2)}\n`);
		}
	});
	afterAll(() => rm(dir, { recursive: true, force: true }));
	return dir;
}

/** `bun run build` in `dir`, then `dist/` copied alone into a new directory. */
async function builtAlone(dir: string): Promise<string> {
	const built = await $`${process.execPath} run build`
		.cwd(dir)
		.nothrow()
		.quiet();
	expect(built.exitCode).toBe(0);
	const alone = await mkdtemp(join(tmpdir(), 'alxia-dist-'));
	await cp(join(dir, 'dist'), join(alone, 'dist'), { recursive: true });
	return alone;
}

/**
 * `bun run build` in `dir`, then `dist/` alone, with no `node_modules`,
 * run as the image runs it (`--no-install`, which would fetch a missing
 * package), with `env` beside `PATH` and `PORT`: `request` answers from
 * it, and SIGTERM stops it with exit 0 — `listen`'s own handler, which
 * the template does not repeat: in a container Bun is process 1, which a
 * signal with no handler leaves running until `docker stop`'s timeout.
 * Resolves to the response's status.
 */
export async function distAnswers(
	dir: string,
	entry: string,
	request: (base: URL) => Promise<Response>,
	env: Record<string, string> = {},
): Promise<number> {
	const alone = await builtAlone(dir);
	const server = Bun.spawn([process.execPath, '--no-install', entry], {
		cwd: alone,
		env: { PATH: process.env['PATH'] ?? '', PORT: '0', ...env },
		stdout: 'pipe',
	});
	try {
		const reader = server.stdout.getReader();
		let out = '';
		let url: string | undefined;
		while (url === undefined) {
			const { done, value } = await reader.read();
			if (done) throw new Error(`${entry} exited: ${out}`);
			out += new TextDecoder().decode(value);
			url = out.match(/listening on (\S+)/)?.[1];
		}
		const { status } = await request(new URL(url));
		server.kill('SIGTERM');
		expect(await server.exited).toBe(0);
		return status;
	} finally {
		server.kill();
		await rm(alone, { recursive: true, force: true });
	}
}

/**
 * `dist/` alone, run with `env` as `distAnswers` runs it, for an app that
 * must refuse to start: its exit code and what it printed, within 10 s.
 */
export async function distRefuses(
	dir: string,
	entry: string,
	env: Record<string, string>,
): Promise<{ code: number | null; output: string }> {
	const alone = await builtAlone(dir);
	const server = Bun.spawn([process.execPath, '--no-install', entry], {
		cwd: alone,
		env: { PATH: process.env['PATH'] ?? '', PORT: '0', ...env },
		stdout: 'pipe',
		stderr: 'pipe',
	});
	const timer = setTimeout(() => server.kill(), 10_000);
	try {
		const code = await server.exited;
		const output = `${await new Response(server.stdout).text()}${await new Response(server.stderr).text()}`;
		return { code, output };
	} finally {
		clearTimeout(timer);
		await rm(alone, { recursive: true, force: true });
	}
}

/** `bun run check:ci` on `dir` after its build: no error, warning or info. */
export async function expectBiomeClean(
	dir: string,
	bundle: string,
): Promise<void> {
	// After the build: dist/ is there, minified, and must be skipped.
	expect(await Bun.file(join(dir, bundle)).exists()).toBe(true);
	const result = await $`${process.execPath} run check:ci --colors=off`
		.cwd(dir)
		.nothrow()
		.quiet();
	const output = `${result.stdout}${result.stderr}`;
	expect(output).not.toMatch(/Found \d+ (error|warning|info)/);
	expect(output).toMatch(/Checked \d+ files/);
	expect(result.exitCode).toBe(0);
}

/** The workspace's `tsc` over `dir`, on Bun: TypeScript 7 exports no bin to resolve. */
export async function expectTypechecks(dir: string): Promise<void> {
	const result = await $`${process.execPath} --bun tsc --noEmit -p ${dir}`
		.cwd(import.meta.dir)
		.nothrow()
		.quiet();
	expect(result.stdout.toString()).toBe('');
	expect(result.exitCode).toBe(0);
}

/** `bun test` in `dir`: `passing` tests, none failing. */
export async function expectSpecPasses(
	dir: string,
	passing: number,
): Promise<void> {
	const result = await $`${process.execPath} test`.cwd(dir).nothrow().quiet();
	const output = result.stderr.toString();
	expect(output).toContain(` ${passing} pass`);
	expect(output).toContain(' 0 fail');
	expect(result.exitCode).toBe(0);
}

/** The Dockerfile's contract: builds, runs the start command on dist/ alone as Bun's user. */
export async function expectDockerfile(
	template: string,
	scripts: Record<string, string>,
	dockerfile: string,
): Promise<void> {
	const cmd = JSON.parse(/^CMD (.+)$/m.exec(dockerfile)?.[1] ?? 'null');
	// start's command, and --no-install: no package is fetched at startup.
	// Its NODE_ENV=production is the image's ENV.
	const start = scripts['start']?.replace(/^NODE_ENV=production /, '');
	expect(scripts['start']).toStartWith('NODE_ENV=production ');
	expect(dockerfile).toContain('\nENV NODE_ENV=production\n');
	expect(cmd.join(' ')).toBe(start?.replace(/^bun /, 'bun --no-install '));
	const [build, final] = dockerfile.split(/^(?=FROM )/m).slice(1);
	expect(build, template).toStartWith('FROM oven/bun:1.5.0 AS build\n');
	expect(build).toContain('--mount=type=secret,id=npm_token');
	expect(build).toContain('bun install --frozen-lockfile');
	expect(build).toContain('RUN bun run build\n');
	expect(final).toStartWith('FROM oven/bun:1.5.0-alpine\n');
	expect(final?.match(/^COPY .+$/gm)).toEqual([
		'COPY --from=build /app/dist ./dist',
	]);
	expect(final).toContain('\nUSER bun\n');
}
