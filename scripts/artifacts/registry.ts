import { npmHeaders } from '../npm-auth';

/** Every package, `@softistx/*` included, is on npm's public registry. */
function registryUrl(name: string): string {
	return `https://registry.npmjs.org/${name.replace('/', '%2F')}`;
}

/** Whether the package's registry knows the package. A network failure answers no. */
export async function onRegistry(name: string): Promise<boolean> {
	const res = await fetch(registryUrl(name), {
		method: 'HEAD',
		headers: npmHeaders(),
	}).catch(() => null);
	return res?.ok ?? false;
}

/** The version npm's `latest` tag names. Throws when the registry cannot say. */
export async function latestOnRegistry(name: string): Promise<string> {
	const res = await fetch(`${registryUrl(name)}/latest`, {
		headers: npmHeaders(),
	});
	if (!res.ok) {
		throw new Error(
			`npm has no latest ${name}: ${res.status} ${res.statusText}`,
		);
	}
	const body = (await res.json()) as { version?: unknown };
	const version = body.version;
	if (typeof version !== 'string') {
		throw new Error(`npm's latest ${name} names no version.`);
	}
	return version;
}
