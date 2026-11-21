#!/usr/bin/env bun
/**
 * Publishes every package whose current version is not on the registry yet,
 * in dependency order, with `bun publish`.
 *
 * This exists instead of `changeset publish` because Changesets shells out to
 * `npm publish`, and Bun is the package manager for this repository: the
 * lockfile is `bun.lock`, `bun pm pack` is what rewrites `workspace:*` into a
 * real version, and `verify:artifacts` reproduces a Bun install specifically.
 * Publishing with a different package manager than the one everything else is
 * verified against is how you ship an artifact nobody tested.
 *
 * `changeset version` still does the versioning and the changelogs — it is
 * pure bookkeeping and touches no registry. Only the publish step is ours.
 *
 * Output format: every published package prints `New tag: <name>@<version>`
 * and, when `$CHANGESETS_OUTPUT` is set, appends one NDJSON `git-tag` event.
 * Both are kept for changesets tooling; the tag is also created locally the
 * way `changeset publish` would. It runs in CI only, from
 * `.github/workflows/publish.yml`.
 *
 * Credentials come from `bunfig.toml`, which reads `$NPM_TOKEN` from the
 * environment. Nothing is written to `~/.npmrc`.
 */

import { appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { $ } from 'bun';
import { npmHeaders } from './npm-auth';

/** One NDJSON event `changesets/action@v2` reads from `$CHANGESETS_OUTPUT`. */
export function changesetsGitTagEvent(
	packageName: string,
	tag: string,
): string {
	return `${JSON.stringify({ type: 'git-tag', tag, packageName })}\n`;
}

export async function appendChangesetsOutput(
	outputPath: string,
	packageName: string,
	tag: string,
): Promise<void> {
	await appendFile(outputPath, changesetsGitTagEvent(packageName, tag));
}

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const REGISTRY = 'https://registry.npmjs.org';

type Pkg = { name: string; version: string; dir: string; deps: Set<string> };

/** The packages to publish: `packages/*` alone, and none marked `private`. */
export async function readPackages(): Promise<Pkg[]> {
	const pkgs: Pkg[] = [];
	for (const rel of [
		...new Bun.Glob('packages/*/package.json').scanSync(ROOT),
	].sort()) {
		const m = await Bun.file(join(ROOT, rel)).json();
		if (m.private) continue;
		const deps = new Set<string>();
		// devDependencies too: `@softistx/alxia-create` reads its own, which name the
		// versions the projects it writes install, so they must be on the
		// registry before it is.
		for (const field of [
			'dependencies',
			'peerDependencies',
			'devDependencies',
		]) {
			for (const dep of Object.keys(m[field] ?? {})) {
				if (dep.startsWith('@softistx/alxia')) deps.add(dep);
			}
		}
		pkgs.push({
			name: m.name,
			version: m.version,
			dir: join(ROOT, rel.replace(/\/package\.json$/, '')),
			deps,
		});
	}
	return pkgs;
}

/** Dependencies first, so a consumer is never on the registry before its dependency. */
export function inDependencyOrder(pkgs: Pkg[]): Pkg[] {
	const byName = new Map(pkgs.map((p) => [p.name, p]));
	const done = new Set<string>();
	const order: Pkg[] = [];
	while (order.length < pkgs.length) {
		const ready = pkgs.filter(
			(p) =>
				!done.has(p.name) &&
				[...p.deps].every((d) => !byName.has(d) || done.has(d)),
		);
		if (ready.length === 0) {
			const stuck = pkgs.filter((p) => !done.has(p.name)).map((p) => p.name);
			throw new Error(`dependency cycle between: ${stuck.join(', ')}`);
		}
		for (const p of ready) {
			order.push(p);
			done.add(p.name);
		}
	}
	return order;
}

/** Already on the registry at this exact version? Then there is nothing to do. */
export async function isPublished(
	name: string,
	version: string,
	fetcher: typeof fetch = fetch,
): Promise<boolean> {
	const res = await fetcher(
		`${REGISTRY}/${name.replace('/', '%2F')}/${version}`,
		{ headers: npmHeaders() },
	);
	// The packages are restricted: npm answers 404 for a version never published.
	if (res.status === 404) return false;
	if (!res.ok) throw new Error(`${name}: npm answered ${res.status}`);
	return true;
}

/** In CI an empty NPM_TOKEN would read every restricted package as 404. */
export function requireTokenInCi(
	env: Record<string, string | undefined> = process.env,
): void {
	if (env.CI && !env.NPM_TOKEN) {
		throw new Error('NPM_TOKEN is empty in CI: refusing to publish');
	}
}

async function main(): Promise<void> {
	requireTokenInCi();
	const packages = inDependencyOrder(await readPackages());
	let published = 0;
	let failed = 0;
	const changesetsOutput = process.env.CHANGESETS_OUTPUT;

	for (const pkg of packages) {
		if (await isPublished(pkg.name, pkg.version)) {
			console.log(`  skip      ${pkg.name}@${pkg.version} (already published)`);
			continue;
		}

		// Output is streamed, not captured: a prompt (2FA) or an error must show
		// at once. CI authenticates with $NPM_TOKEN only, never a web login.
		const result = await $`bun publish`.cwd(pkg.dir).nothrow();

		if (result.exitCode === 0) {
			published++;
			console.log(`  published ${pkg.name}@${pkg.version}`);

			// the release tags are pushed by hand (`changeset tag`); this one stays local, created
			// here the way `changeset publish` would. `--force` because a re-run
			// after a partial failure must not stop on a tag it already made.
			const tag = `${pkg.name}@${pkg.version}`;
			const tagged = await $`git tag --force ${tag}`
				.cwd(ROOT)
				.quiet()
				.nothrow();
			if (tagged.exitCode !== 0) {
				console.error(`  warning   could not tag ${tag}`);
				console.error(`            ${tagged.stderr.toString().trim()}`);
			}

			// v1 parsed this stdout line; keep it so a leftover runner still
			// creates GitHub releases. v2 reads `$CHANGESETS_OUTPUT` instead.
			console.log(`New tag: ${tag}`);
			if (changesetsOutput) {
				await appendChangesetsOutput(changesetsOutput, pkg.name, tag);
			}
		} else {
			failed++;
			console.error(`  FAILED    ${pkg.name}@${pkg.version}`);
		}
	}

	console.log(
		`\n${published} published, ${failed} failed, ` +
			`${packages.length - published - failed} already up to date.`,
	);

	if (failed > 0) {
		console.error(
			'\nA publish failed. If it says two-factor authentication is required, the\n' +
				'token in $NPM_TOKEN is not a granular access token — npm no longer\n' +
				'accepts classic tokens for publishing. See AGENTS.md.',
		);
		process.exit(1);
	}
}

if (import.meta.main) {
	await main();
}
