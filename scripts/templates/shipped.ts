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
export type TemplateName =
	| 'minimal'
	| 'api'
	| 'graphql'
	| 'react-router'
	| 'product';

/** By folder of `templates/`: a template, or what an option composes onto one. */
const SHIPPED: Readonly<
	Record<
		| TemplateName
		| 'graphql-clavix'
		| 'layers/clavix-api'
		| 'react-router-clavix'
		| 'layers/clavix-bff'
		| 'layers/product-api'
		| 'layers/product-ui'
		| 'layers/product-api-multi'
		| 'layers/product-ui-multi'
		| 'layers/product-multi',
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
	product: [
		'gitignore',
		'_biome.json',
		'.dockerignore',
		'.env.example',
		'.vscode/extensions.json',
		'.vscode/settings.json',
		'AGENTS.md',
		'Dockerfile',
		'README.md',
		'compose.yaml',
		'package.json',
		'packages/README.md',
	],
	'layers/product-api': [
		'.env.example',
		'overrides.json',
		'package.merge.json',
		'removes.json',
		'src/auth/mock.ts',
		'src/context.ts',
		'src/mail/mailer.ts',
		'src/mail/mailer.spec.ts',
	],
	'layers/product-ui': [
		'.env.example',
		'codegen.ts',
		'overrides.json',
		'package.merge.json',
		'removes.json',
		'schema.graphql',
		'scripts/copy-icons.ts',
		'app/app.css',
		'app/auth-mock.server.ts',
		'app/clavix.server.ts',
		'app/entry.server.tsx',
		'app/generated/gql.ts',
		'app/generated/graphql.ts',
		'app/graphql.server.ts',
		'app/graphql/documents.ts',
		'app/i18n/index.ts',
		'app/i18n/resources.ts',
		'app/identity-claims.server.ts',
		'app/identity-claims.server.spec.ts',
		'app/identity.server.ts',
		'app/note.server.ts',
		'app/root.tsx',
		'app/routes.ts',
		'app/components/app-link.tsx',
		'app/components/auth-frame.tsx',
		'app/components/brand-mark.tsx',
		'app/components/landing-bands.tsx',
		'app/components/legal-page.tsx',
		'app/components/public-frame.tsx',
		'app/components/settings-sections.tsx',
		'app/routes/home.tsx',
		'app/routes/landing.tsx',
		'app/routes/privacy.tsx',
		'app/routes/settings.tsx',
		'app/routes/shell.tsx',
		'app/routes/sign-in.tsx',
		'app/routes/terms.tsx',
		'app/server.ts',
		'app/session.server.ts',
		'app/settings.server.ts',
		'app/settings.server.spec.ts',
		'app/language.server.ts',
		'app/language.server.spec.ts',
		'app/routes/language.ts',
		'app/pwa.ts',
		'app/service-worker.ts',
		'app/manifest.server.ts',
		'app/manifest.server.spec.ts',
		'app/csp.server.ts',
		'app/csp.server.spec.ts',
		'app/feedback.server.ts',
		'app/feedback.server.spec.ts',
		'app/components/feedback-widget.tsx',
		'public/offline.html',
		'public/pwa-64x64.png',
		'public/pwa-192x192.png',
		'public/pwa-512x512.png',
		'public/maskable-icon-512x512.png',
		'react-router.config.ts',
		'vite.config.ts',
	],
	// `--tenancy multi`: organisations, laid over the product's API and UI.
	'layers/product-api-multi': [
		'codegen.ts',
		'overrides.json',
		'schema.graphql',
		'src/app.spec.ts',
		'src/generated/resolvers.ts',
		'src/organisations/organisations.ts',
		'src/organisations/scoped.ts',
		'src/organisations/scoped.spec.ts',
		'src/resolvers.ts',
		'src/store.ts',
	],
	'layers/product-ui-multi': [
		'overrides.json',
		'removes.json',
		'schema.graphql',
		'app/components/account-controls.tsx',
		'app/generated/gql.ts',
		'app/generated/graphql.ts',
		'app/generated/index.ts',
		'app/graphql/documents.ts',
		'app/i18n/index.ts',
		'app/i18n/organisations.ts',
		'app/i18n/organisations.spec.ts',
		'app/organisation-api.server.ts',
		'app/organisation.server.ts',
		'app/organisation.server.spec.ts',
		'app/organisation.ts',
		'app/routes.ts',
		'app/routes.spec.ts',
		'app/routes/entry.ts',
		'app/routes/organisation-home.tsx',
		'app/routes/organisation-new.tsx',
		'app/routes/organisations.tsx',
		'app/routes/shell.tsx',
	],
	'layers/product-multi': ['AGENTS.md', 'overrides.json'],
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
