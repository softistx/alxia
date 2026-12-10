/** The templates `verify-templates.ts` creates, and what each project must hold and answer. */
import { inTurn, pageAndAsset } from './serve';
import type { TemplateName } from './shipped';

/** What `verify-templates.ts` proves of one template. */
export interface Check {
	readonly template: TemplateName;
	/** The `--auth` the project is created with, when it has one. */
	readonly auth?: 'clavix';
	/** The `--tenancy` the project is created with, when it is not the default (`single`). */
	readonly tenancy?: 'multi';
	/** Files the project must hold, as a template copied them. */
	readonly files: readonly string[];
	readonly scripts: readonly string[];
	readonly request: (base: string) => Promise<Response>;
	readonly expected: number;
	/** What the production server and the image are run with, beside `PORT` and `NODE_ENV=production`. */
	readonly env?: Readonly<Record<string, string>>;
	/** A repository of two apps has no `start` or single image at its root: those steps are skipped. */
	readonly apps?: boolean;
}

/** The api template's key in the checks: required outside development and test. */
const API_KEY = 'template-check';

export const CHECKS: readonly Check[] = [
	{
		template: 'minimal',
		files: [
			'.gitignore',
			'.dockerignore',
			'.vscode/extensions.json',
			'.vscode/settings.json',
			'biome.json',
			'Dockerfile',
			'src/index.ts',
			'src/index.spec.ts',
		],
		// verify: check:ci, typecheck, then test.
		scripts: ['verify', 'build'],
		request: (base) => fetch(`${base}/`),
		expected: 200,
	},
	{
		template: 'api',
		files: [
			'.gitignore',
			'.dockerignore',
			'.env.example',
			'.vscode/extensions.json',
			'.vscode/settings.json',
			'biome.json',
			'Dockerfile',
			'openapi.yaml',
			'openapi-codegen.config.ts',
			'src/app.ts',
			'src/context.ts',
			'src/env.ts',
			'src/generated/alxia.ts',
			'src/routes/todos.ts',
		],
		// verify: generate --check, check:ci, typecheck, then test.
		scripts: ['verify', 'build'],
		// A todo, the probe, and the API reference with openapi.yaml bundled:
		// the image holds no copy of it.
		request: inTurn([
			[
				(base) =>
					fetch(`${base}/todos`, {
						method: 'POST',
						headers: {
							'content-type': 'application/json',
							'x-api-key': API_KEY,
						},
						body: JSON.stringify({ title: 'From the template check' }),
					}),
				201,
			],
			[(base) => fetch(`${base}/health`), 200],
			[(base) => fetch(`${base}/docs`), 200],
			[(base) => fetch(`${base}/docs/openapi.json`), 200],
		]),
		expected: 200,
		env: { API_KEY, API_DOCS: 'true' },
	},
	{
		template: 'graphql',
		files: [
			'.gitignore',
			'.dockerignore',
			'.env.example',
			'.vscode/extensions.json',
			'.vscode/settings.json',
			'biome.json',
			'Dockerfile',
			'codegen.ts',
			'schema.graphql',
			'src/app.ts',
			'src/context.ts',
			'src/env.ts',
			'src/generated/resolvers.ts',
			'src/resolvers.ts',
		],
		// verify: generate --check, check:ci, typecheck, then test.
		scripts: ['verify', 'build'],
		// The query a client sends first: the endpoint answers, schema inside
		// dist/; then the probe.
		request: inTurn([
			[
				(base) =>
					fetch(`${base}/graphql`, {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({ query: '{ __typename }' }),
					}),
				200,
			],
			[(base) => fetch(`${base}/health`), 200],
		]),
		expected: 200,
	},
	{
		template: 'graphql',
		auth: 'clavix',
		files: [
			'.gitignore',
			'.env.example',
			'biome.json',
			'Dockerfile',
			'schema.graphql',
			'src/app.ts',
			'src/context.ts',
			'src/env.ts',
			'src/auth/clavix.ts',
			'src/auth/picture.ts',
		],
		scripts: ['verify', 'build'],
		// Anonymous queries stay open; the viewer is the token's account.
		request: inTurn([
			[
				(base) =>
					fetch(`${base}/graphql`, {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({ query: '{ __typename }' }),
					}),
				200,
			],
			[(base) => fetch(`${base}/health`), 200],
		]),
		expected: 200,
		env: {
			CLAVIX_ISSUER: 'https://acme.clavix.example',
			CLAVIX_AUDIENCE: 'https://api.example.com',
			CLAVIX_API_ORIGIN: 'https://api.example.com',
			CLAVIX_SCOPE: 'notes',
		},
	},
	{
		template: 'react-router',
		files: [
			'.gitignore',
			'.vscode/extensions.json',
			'biome.json',
			'bunfig.toml',
			'Dockerfile',
			'vite.config.ts',
			'app/root.tsx',
		],
		scripts: ['typecheck', 'build'],
		request: pageAndAsset,
		expected: 200,
	},
	{
		template: 'react-router',
		auth: 'clavix',
		files: [
			'.gitignore',
			'.env.example',
			'biome.json',
			'Dockerfile',
			'app/clavix.server.ts',
			'app/routes/sign-in.tsx',
			'app/routes/auth/clavix-start.ts',
			'app/routes/auth/clavix-callback.ts',
			'app/routes/auth/sign-out.ts',
		],
		scripts: ['typecheck', 'build'],
		// The home page is public; the start of the sign-in needs the issuer.
		request: pageAndAsset,
		expected: 200,
		env: {
			APP_ORIGIN: 'https://app.example.com',
			API_PUBLIC_URL: 'https://api.example.com',
			CLAVIX_SCOPE: 'notes',
			CLAVIX_ISSUER: 'https://acme.clavix.example',
			CLAVIX_CLIENT_ID: 'template-check',
			CLAVIX_CLIENT_SECRET: 'template-check-secret',
			CLAVIX_SESSION_SECRET: 'x'.repeat(40),
		},
	},
	{
		template: 'product',
		apps: true,
		files: [
			'.gitignore',
			'.dockerignore',
			'.env.example',
			'biome.json',
			'compose.yaml',
			'Dockerfile',
			'apps/api/src/app.ts',
			'apps/ui/app/root.tsx',
			'apps/ui/app/graphql.server.ts',
			'apps/ui/app/session.server.ts',
			'apps/ui/app/routes/landing.tsx',
			'apps/ui/app/routes/terms.tsx',
			'apps/ui/app/routes/privacy.tsx',
			'apps/ui/app/routes/shell.tsx',
			'apps/ui/app/routes/settings.tsx',
			'apps/ui/app/settings.server.ts',
			'apps/ui/app/manifest.server.ts',
			'apps/ui/app/service-worker.ts',
			'apps/ui/public/offline.html',
			'apps/ui/public/pwa-192x192.png',
			'apps/api/src/mail/mailer.ts',
			'apps/ui/schema.graphql',
		],
		// Both apps, from the root: generate, typecheck and build.
		scripts: ['schema:check', 'typecheck', 'build'],
		request: pageAndAsset,
		expected: 200,
	},
	{
		// The product with organisations: the tenant is an id in the path, the
		// picker and the switcher come before and inside the shell.
		template: 'product',
		tenancy: 'multi',
		apps: true,
		files: [
			'.gitignore',
			'.env.example',
			'biome.json',
			'compose.yaml',
			'Dockerfile',
			'apps/api/src/app.ts',
			'apps/api/src/organisations/organisations.ts',
			'apps/api/src/organisations/scoped.ts',
			'apps/ui/app/root.tsx',
			'apps/ui/app/organisation.server.ts',
			'apps/ui/app/routes/entry.ts',
			'apps/ui/app/routes/organisations.tsx',
			'apps/ui/app/routes/organisation-new.tsx',
			'apps/ui/app/routes/organisation-home.tsx',
			'apps/ui/app/routes/shell.tsx',
			'apps/ui/app/routes/settings.tsx',
			'apps/ui/schema.graphql',
		],
		scripts: ['schema:check', 'typecheck', 'build'],
		request: pageAndAsset,
		expected: 200,
	},
];
