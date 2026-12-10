/** What the copy and template specs share: the ranges they copy with, and a template's stored files. */
import { join } from 'node:path';
import { TEMPLATES } from '../src/copy';

/** The ranges the specs copy `@softistx/alxia*` with. */
export const ALXIA = {
	'@softistx/alxia': '^0.3.0',
	'@softistx/alxia-clavix': '^0.14.0',
	'@softistx/alxia-env': '^0.1.0',
	'@softistx/alxia-graphql': '^0.2.0',
	'@softistx/alxia-openapi': '^0.4.0',
	'@softistx/alxia-react-router': '^0.2.0',
	'@softistx/alxia-redis': '^0.1.0',
	'@softistx/alxia-secure-headers': '^0.6.0',
	'@softistx/alxia-tenancy': '^0.1.0',
};

/** Every file a template stores, by its path under `templates/<name>/`. */
export const storedPaths = (name: string) =>
	Array.fromAsync(
		new Bun.Glob('**').scan({ cwd: join(TEMPLATES, name), dot: true }),
	).then((paths) => paths.filter((path) => !path.endsWith('.DS_Store')));
