import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { browser } from '../../test/fixture';
import { isolatedServer } from '../../test/vite';

const ROUTE = `import { ClavixNoticeAlert } from '@softistx/alxia-react-router/clavix/react';
import { IconSpritesProvider } from '@softistx/material/components';

export default function Clavix() {
	return (
		<IconSpritesProvider base="/own/sprites/">
			<ClavixNoticeAlert notice={{ kind: 'signed-out' }} endSessionUrl={null} />
		</IconSpritesProvider>
	);
}
`;

describe('react-router dev, an app that inlines @softistx/material', () => {
	let server: Awaited<ReturnType<typeof isolatedServer>>;

	beforeAll(async () => {
		server = await isolatedServer(
			// As an app on material does: its own imports go through Vite.
			(source) =>
				source.replace(
					'ssr: {',
					"ssr: { noExternal: ['@softistx/material', '@softistx/material-core'],",
				),
			async (root) => {
				await Bun.write(join(root, 'app', 'routes', 'clavix.tsx'), ROUTE);
				const routes = join(root, 'app', 'routes.ts');
				await Bun.write(
					routes,
					(await Bun.file(routes).text()).replace(
						'] satisfies',
						"\troute('clavix', 'routes/clavix.tsx'),\n] satisfies",
					),
				);
			},
		);
	}, 60_000);
	afterAll(async () => {
		await server?.close();
	});

	test("/clavix/react reads the app's material contexts in the server render", async () => {
		const response = await fetch(`${server.base}/clavix`, { headers: browser });
		const html = await response.text();
		expect(response.status).toBe(200);
		expect(html).toContain('href="/own/sprites/');
		expect(html).not.toContain('href="/assets/icons/sprites/');
	}, 60_000);
});
