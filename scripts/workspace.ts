/**
 * Runs one script in every package, a package only once every sibling it
 * names — in any dependency field — has run it. `bun run --filter` started
 * dependents beside their dependencies on a clean checkout: a package
 * type-checked against an `@softistx/alxia` with no declarations yet.
 *
 * Packages of one wave run in parallel. Folders after the script run in
 * turn, each once the one before it is done: `packages` by default, and
 * `examples` after it for `typecheck` and `test`, so an example runs
 * against every package built and checked.
 *
 *   bun run scripts/workspace.ts build
 *   bun run scripts/workspace.ts test packages examples
 *   bun run scripts/workspace.ts test packages examples --since=origin/develop
 *
 * With `--since=<ref>` only the packages changed since `<ref>` run, and those
 * that depend on them (see `affected`): a pull request's CI tests what it
 * touches, not the whole workspace.
 */
import { join, relative } from 'node:path';
import { $ } from 'bun';
import { ROOT } from './artifacts/packages';

export interface Node {
	readonly name: string;
	readonly dir: string;
	readonly needs: readonly string[];
}

const FIELDS = [
	'dependencies',
	'devDependencies',
	'peerDependencies',
	'optionalDependencies',
] as const;

/** The packages in waves: each wave needs only those before it. */
export function waves(nodes: readonly Node[]): Node[][] {
	const done = new Set<string>();
	const names = new Set(nodes.map((node) => node.name));
	let left = [...nodes];
	const result: Node[][] = [];
	while (left.length > 0) {
		const ready = left.filter((node) =>
			node.needs.every((need) => !names.has(need) || done.has(need)),
		);
		if (ready.length === 0) {
			throw new Error(
				`A dependency cycle between ${left.map((node) => node.name).join(', ')}`,
			);
		}
		for (const node of ready) done.add(node.name);
		left = left.filter((node) => !ready.includes(node));
		result.push(ready);
	}
	return result;
}

/**
 * Paths that belong to no package and change no build, test or type: docs,
 * changesets, licence, notes. Everything else outside `packages/` and
 * `examples/` (the lockfile, root manifest, tsconfigs, Biome, `build.ts`,
 * `bunfig.toml`, `.github/`, `scripts/`) can change any package's result.
 */
const INERT = [
	/^docs\//,
	/^\.changeset\//,
	/^\.claude\//,
	/^[^/]+\.md$/,
	/^LICENSE$/,
	/^\.gitignore$/,
	/^\.nxgt-issues\.json$/,
];

/**
 * The names to run for the files changed: those of the packages holding a
 * changed file, plus every package that needs one of them, transitively (a
 * dependent is checked against the change). `undefined` means everything: a
 * file outside the packages that can change any of them changed, or one under
 * `packages/` or `examples/` that no workspace member owns.
 */
export function affected(
	nodes: readonly Node[],
	changed: readonly string[],
): Set<string> | undefined {
	const roots = new Set<string>();
	for (const file of changed) {
		const owner = nodes.find((node) =>
			file.startsWith(`${relative(ROOT, node.dir)}/`),
		);
		if (owner !== undefined) roots.add(owner.name);
		else if (/^(packages|examples)\//.test(file)) return undefined;
		else if (!INERT.some((pattern) => pattern.test(file))) return undefined;
	}
	let grew = true;
	while (grew) {
		grew = false;
		for (const node of nodes) {
			if (roots.has(node.name)) continue;
			if (node.needs.some((need) => roots.has(need))) {
				roots.add(node.name);
				grew = true;
			}
		}
	}
	return roots;
}

/** The files changed on this branch since it left `ref`. */
export async function changedSince(ref: string): Promise<string[]> {
	const run = await $`git diff --name-only --no-renames ${ref}...HEAD`
		.cwd(ROOT)
		.quiet();
	return run.stdout.toString().split('\n').filter(Boolean);
}

/** The workspace folders a script can run in, in the order they may run. */
export const FOLDERS = ['packages', 'examples'] as const;
export type Folder = (typeof FOLDERS)[number];

function isFolder(arg: string): arg is Folder {
	return (FOLDERS as readonly string[]).includes(arg);
}

/** The folders named after the script, `packages` when none is. */
export function foldersOf(args: readonly string[]): Folder[] {
	if (args.length === 0) return ['packages'];
	return args.map((arg) => {
		if (!isFolder(arg)) {
			throw new Error(
				`Unknown folder ${arg}: expected ${FOLDERS.join(' or ')}.`,
			);
		}
		return arg;
	});
}

/** The workspace members directly under `folder`, in a stable order. */
export async function readNodes(folder: Folder): Promise<Node[]> {
	const nodes: Node[] = [];
	for (const rel of [
		...new Bun.Glob(`${folder}/*/package.json`).scanSync(ROOT),
	].sort()) {
		const manifest = await Bun.file(join(ROOT, rel)).json();
		const needs = new Set<string>();
		for (const field of FIELDS) {
			for (const name of Object.keys(manifest[field] ?? {})) needs.add(name);
		}
		needs.delete(manifest.name);
		nodes.push({
			name: manifest.name,
			dir: join(ROOT, rel.replace(/\/package\.json$/, '')),
			needs: [...needs],
		});
	}
	return nodes;
}

if (import.meta.main) {
	const [script, ...all] = process.argv.slice(2);
	const since = all.find((arg) => arg.startsWith('--since='));
	const rest = all.filter((arg) => arg !== since);
	if (script === undefined) {
		console.error(
			'Usage: bun run scripts/workspace.ts <script> [packages] [examples]',
		);
		process.exit(1);
	}
	let folders: Folder[];
	try {
		folders = foldersOf(rest);
	} catch (error) {
		console.error((error as Error).message);
		process.exit(1);
	}
	let only: Set<string> | undefined;
	if (since !== undefined) {
		const everyone = [
			...(await readNodes('packages')),
			...(await readNodes('examples')),
		];
		const changed = await changedSince(since.slice('--since='.length));
		only = affected(everyone, changed);
		console.log(
			only === undefined
				? `${script}: a root file changed, every package runs.`
				: `${script}: ${only.size} package(s) affected by ${changed.length} changed file(s): ${[...only].join(', ') || 'none'}.`,
		);
	}
	const plan: Node[][] = [];
	for (const folder of folders) {
		const nodes = await readNodes(folder);
		plan.push(
			...waves(
				only === undefined ? nodes : nodes.filter((n) => only.has(n.name)),
			),
		);
	}
	for (const wave of plan) {
		const results = await Promise.all(
			wave.map(async (node) => {
				const run = await $`bun run ${script}`.cwd(node.dir).nothrow().quiet();
				const output = `${run.stdout}${run.stderr}`.trim();
				if (output) console.log(output.replace(/^/gm, `${node.name}: `));
				return run.exitCode === 0 ? undefined : node.name;
			}),
		);
		const failed = results.filter((name) => name !== undefined);
		if (failed.length > 0) {
			console.error(`${script} failed in ${failed.join(', ')}`);
			process.exit(1);
		}
	}
}
