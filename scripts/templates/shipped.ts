/** What `@softistx/alxia-create`'s tarball must hold of each template. */
import type { Tarball } from '../artifacts/tarball';
import { report } from './report';

/**
 * `bun publish` leaves every `.gitignore` and `bunfig.toml` out of a
 * tarball, so the templates ship them as `gitignore` and `_bunfig.toml`,
 * renamed when they are copied; `biome.json` is `_biome.json`, which this
 * repository's Biome would refuse as a nested root. `.vscode/` ships as it is.
 */
/** The templates `@softistx/alxia-create` ships. */
export type TemplateName = 'minimal' | 'api' | 'graphql' | 'react-router';

/** By folder of `templates/`: a template, or what an option composes onto one. */
const SHIPPED: Readonly<
	Record<
		| TemplateName
		| 'graphql-clavix'
		| 'layers/clavix-api'
		| 'react-router-clavix'
		| 'layers/clavix-bff',
		readonly string[]
	>
> = {
	minimal: [
		'gitignore',
		'_biome.json',
		'.dockerignore',
		'.vscode/extensions.json',
		'.vscode/settings.json',
		'Dockerfile',
		'package.json',
		'src/index.ts',
		'src/index.spec.ts',
	],
	api: [
		'gitignore',
		'_biome.json',
		'.dockerignore',
		'.env.example',
		'.vscode/extensions.json',
		'.vscode/settings.json',
		'Dockerfile',
		'openapi.yaml',
		'openapi-codegen.config.ts',
		'package.json',
		'src/app.ts',
		'src/context.ts',
		'src/env.ts',
		'src/generated/alxia.ts',
		'src/generated/operations.ts',
		'src/generated/paths.ts',
		'src/generated/types.ts',
		'src/generated/zod.ts',
		'src/routes/todos.ts',
	],
	graphql: [
		'gitignore',
		'_biome.json',
		'.dockerignore',
		'.env.example',
		'.vscode/extensions.json',
		'.vscode/settings.json',
		'Dockerfile',
		'codegen.ts',
		'package.json',
		'schema.graphql',
		'src/app.ts',
		'src/context.ts',
		'src/env.ts',
		'src/generated/resolvers.ts',
		'src/graphql.d.ts',
		'src/resolvers.ts',
		'src/schema.ts',
		'src/server.ts',
		'src/store.ts',
	],
	'graphql-clavix': [
		'_bunfig.toml',
		'.env.example',
		'overrides.json',
		'src/app.ts',
		'src/app.spec.ts',
		'src/context.ts',
		'src/env.ts',
	],
	'layers/clavix-api': [
		'package.merge.json',
		'src/auth/clavix.ts',
		'src/auth/clavix.spec.ts',
		'src/auth/picture.ts',
		'src/auth/picture.spec.ts',
		'src/auth/test-env.ts',
		'src/auth/test-issuer.ts',
	],
	'react-router': [
		'gitignore',
		'_bunfig.toml',
		'_biome.json',
		'.dockerignore',
		'.vscode/extensions.json',
		'.vscode/settings.json',
		'Dockerfile',
		'package.json',
		'vite.config.ts',
	],
	'react-router-clavix': [
		'.env.example',
		'overrides.json',
		'app/routes.ts',
		'app/routes/home.tsx',
	],
	'layers/clavix-bff': [
		'package.merge.json',
		'app/clavix-config.server.ts',
		'app/clavix.server.ts',
		'app/clavix.server.spec.ts',
		'app/clavix-test-issuer.ts',
		'app/routes/sign-in.tsx',
		'app/routes/media-account-picture.ts',
		'app/routes/auth/clavix-start.ts',
		'app/routes/auth/clavix-callback.ts',
		'app/routes/auth/sign-out.ts',
	],
};

export function templateShipped(tarballs: readonly Tarball[]): boolean {
	const create = tarballs.find(
		({ manifest }) => manifest['name'] === '@softistx/alxia-create',
	);
	const entries = create?.entries ?? [];
	return Object.entries(SHIPPED).every(([template, files]) =>
		report(
			files.every((file) =>
				entries.includes(`package/templates/${template}/${file}`),
			),
			`@softistx/alxia-create's tarball holds templates/${template}: ${files.join(', ')}`,
		),
	);
}
