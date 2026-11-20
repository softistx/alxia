import { reactRouter } from '@react-router/dev/vite';
import { alxia } from '@softistx/alxia-react-router/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// See vite.config.ts: these are linked, not installed.
	ssr: { external: ['@softistx/alxia-react-router', '@softistx/alxia'] },
	// After React Router's: the plugin runs first wherever it is listed.
	plugins: [reactRouter(), alxia()],
});
