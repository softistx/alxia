/** Writes a template's project, its dependencies moved to the registry's newest. */

import { join } from 'node:path';
import { type Auth, NAME, type Template, type Tenancy } from './args';
import { copyTemplate } from './copy';
import type { Io } from './io';
import { bumpDependencies, registryUrl } from './registry';
import { packageName } from './target';
import type { AlxiaPackage } from './versions';

/** Writes the project into `target`. */
export async function write(
	target: string,
	template: Template,
	alxia: Record<AlxiaPackage, string>,
	io: Io,
	root?: string,
	auth: Auth = 'none',
	tenancy: Tenancy = 'single',
): Promise<true> {
	const { manifest, packages, files } = await copyTemplate(
		template,
		packageName(target),
		alxia,
		root,
		undefined,
		auth,
		tenancy,
	);
	const manifests = { 'package.json': manifest, ...packages };

	io.out('Resolving the newest versions alxia accepts...');
	// One lookup per package for the whole run, however many manifests name it.
	const call = io.fetch ?? ((request: Request) => fetch(request));
	const answers = new Map<string, Promise<{ body: string; status: number }>>();
	const registry = {
		url: registryUrl(io.env),
		fetch: async (request: Request) => {
			let answer = answers.get(request.url);
			if (answer === undefined) {
				answer = call(request).then(async (response) => ({
					body: await response.text(),
					status: response.status,
				}));
				answers.set(request.url, answer);
			}
			const { body, status } = await answer;
			return new Response(body, { status });
		},
	};
	const failed = new Set<string>();
	for (const [path, m] of Object.entries(manifests)) {
		const bumped = await bumpDependencies(m, registry, alxia);
		const where = path === 'package.json' ? '' : `${path}: `;
		for (const line of bumped.moved) io.out(`  ${where}${line}`);
		for (const line of [...bumped.held, ...bumped.unmatched, ...bumped.behind])
			io.out(`  ${where}${line}`);
		for (const pkg of bumped.failed) failed.add(pkg);
	}
	if (failed.size > 0) {
		io.err(
			`${NAME}: warning: the registry did not answer for ${[...failed].join(', ')}; ` +
				'kept the versions the template ships.',
		);
	}

	for (const [file, content] of Object.entries(files)) {
		await Bun.write(join(target, file), content);
	}
	for (const [path, m] of Object.entries(manifests)) {
		await Bun.write(join(target, path), `${JSON.stringify(m, null, 2)}\n`);
	}
	return true;
}
