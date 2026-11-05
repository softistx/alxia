/**
 * Where a package is asked of: `@softistx/*` is private, on GitHub Packages,
 * read with `$GITHUB_TOKEN`; everything else is on npm's public registry.
 */
function registryOf(name: string): { url: string; headers: HeadersInit } {
	const path = name.replace('/', '%2F');
	if (name.startsWith('@softistx/')) {
		return {
			url: `https://npm.pkg.github.com/${path}`,
			headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN ?? ''}` },
		};
	}
	return { url: `https://registry.npmjs.org/${path}`, headers: {} };
}

/** Whether the package's registry knows the package. A network failure answers no. */
export async function onRegistry(name: string): Promise<boolean> {
	const { url, headers } = registryOf(name);
	const res = await fetch(url, { method: 'HEAD', headers }).catch(() => null);
	return res?.ok ?? false;
}

/** The version npm's `latest` tag names. Throws when the registry cannot say. */
export async function latestOnRegistry(name: string): Promise<string> {
	const { url, headers } = registryOf(name);
	// GitHub Packages has no `/latest` route: its packument holds the tag.
	const private_ = name.startsWith('@softistx/');
	const res = await fetch(private_ ? url : `${url}/latest`, { headers });
	if (!res.ok) {
		throw new Error(
			`npm has no latest ${name}: ${res.status} ${res.statusText}`,
		);
	}
	const body = (await res.json()) as {
		version?: unknown;
		'dist-tags'?: { latest?: unknown };
	};
	const version = private_ ? body['dist-tags']?.latest : body.version;
	if (typeof version !== 'string') {
		throw new Error(`npm's latest ${name} names no version.`);
	}
	return version;
}
