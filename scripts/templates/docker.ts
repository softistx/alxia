/** A template's Docker image, built and run, and what it answers. */
import { join } from 'node:path';
import { $ } from 'bun';
import { answered, freePort } from './serve';

/** Whether a Docker daemon answers: CI's ubuntu runners have one. */
export async function dockerRuns(): Promise<boolean> {
	const info = await $`docker info --format {{.ServerVersion}}`
		.nothrow()
		.quiet();
	return info.exitCode === 0;
}

/**
 * The `docker build` flags passing the npm read token as a BuildKit secret:
 * `NPM_SOFTISTX_READ_TOKEN`, else `NPM_TOKEN`; none when both are unset or empty.
 */
export function dockerSecretFlags(
	env: Readonly<Record<string, string | undefined>>,
): string[] {
	if (env.NPM_SOFTISTX_READ_TOKEN) {
		return ['--secret', 'id=npm_token,env=NPM_SOFTISTX_READ_TOKEN'];
	}
	return env.NPM_TOKEN ? ['--secret', 'id=npm_token,env=NPM_TOKEN'] : [];
}

/**
 * Builds the project's `Dockerfile`, runs the image and resolves to what
 * `request` answers from the container. `bun.lock` names the packed
 * tarballs on the registry at localhost, which is not the build's: it is
 * pointed at the host as `host.docker.internal` first, which Docker Desktop
 * resolves and `--add-host` maps on Linux. The registry listens on every
 * interface. When `NPM_SOFTISTX_READ_TOKEN` (else `NPM_TOKEN`) is set, it is
 * passed to the build as the BuildKit secret `npm_token`, which the
 * Dockerfiles read for the install of private `@softistx` packages; with
 * neither set, the build has none.
 */
export async function dockerServed(
	dir: string,
	tag: string,
	registryUrl: string,
	request: (base: string) => Promise<Response>,
	env: Readonly<Record<string, string>> = {},
): Promise<number> {
	const lock = Bun.file(join(dir, 'bun.lock'));
	const host = registryUrl.replace('//localhost:', '//host.docker.internal:');
	await Bun.write(lock, (await lock.text()).replaceAll(registryUrl, host));
	const secret = dockerSecretFlags(process.env);
	const built =
		await $`docker build --add-host=host.docker.internal:host-gateway ${secret} -t ${tag} .`
			.cwd(dir)
			.env({ ...process.env, DOCKER_BUILDKIT: '1' })
			.nothrow();
	if (built.exitCode !== 0) return -1;
	// The image's size, in the log: what a change to the Dockerfile costs.
	await $`docker images ${tag} --format ${'{{.Repository}} {{.Size}}'}`.nothrow();
	const port = freePort();
	const name = `${tag}-${port}`;
	try {
		const flags = Object.entries(env).flatMap(([key, value]) => [
			'-e',
			`${key}=${value}`,
		]);
		const ran =
			await $`docker run -d --rm --name ${name} -p ${port}:3000 ${flags} ${tag}`.nothrow();
		if (ran.exitCode !== 0) return -1;
		return await answered(port, request);
	} finally {
		await $`docker logs ${name}`.nothrow();
		await $`docker rm -f ${name}`.nothrow().quiet();
		await $`docker rmi ${tag}`.nothrow().quiet();
	}
}
