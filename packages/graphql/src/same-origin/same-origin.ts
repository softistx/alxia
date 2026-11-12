import type { Plugin } from 'graphql-yoga';

/** Options of {@link sameOrigin}. */
export interface SameOriginOptions {
	/**
	 * Origins (`https://app.example.com`) or hosts (`app.example.com`,
	 * `app.example.com:8443`) accepted besides the request URL's own host.
	 * Needed behind a proxy that rewrites the host, or for a trusted sibling.
	 */
	readonly allow?: readonly string[];
	/**
	 * Refuse a `POST` whose `Content-Type` is not `application/json`, which an
	 * HTML form cannot send. Default `true`.
	 */
	readonly json?: boolean;
	/**
	 * The answer to a refused request, instead of the default 403 `FORBIDDEN`
	 * JSON error. Receives the request; send no CORS header, so a foreign page
	 * cannot read it.
	 */
	readonly refuse?: (request: Request) => Response | Promise<Response>;
}

function hostOf(value: string): string | null {
	try {
		return new URL(value).host;
	} catch {
		return null;
	}
}

function hostsOf(allow: readonly string[]): ReadonlySet<string> {
	const hosts = new Set<string>();
	for (const entry of allow) {
		const host = entry.includes('://') ? hostOf(entry) : entry.toLowerCase();
		if (host === null || host === '') {
			throw new TypeError(
				`sameOrigin({ allow }): "${entry}" is neither an origin nor a host`,
			);
		}
		hosts.add(host);
	}
	return hosts;
}

const forbidden = (): Response =>
	new Response(
		JSON.stringify({
			errors: [
				{
					message: 'Cross-origin requests are not allowed',
					extensions: { code: 'FORBIDDEN' },
				},
			],
		}),
		{
			status: 403,
			// No CORS header: a foreign page cannot read the answer either.
			headers: {
				'content-type': 'application/json',
				'cache-control': 'no-store',
			},
		},
	);

/**
 * A Yoga plugin for a GraphQL endpoint authenticated by a cookie: a request
 * whose `Origin` is not the endpoint's own host (or one of `allow`), `Origin:
 * null` included, and, unless `json` is `false`, a `POST` that is not
 * `application/json`, is answered 403 before anything is parsed or run. A
 * request with no `Origin` (not a browser) passes. List it first.
 */
export function sameOrigin(options: SameOriginOptions = {}): Plugin {
	const allowed = hostsOf(options.allow ?? []);
	const json = options.json !== false;
	const refuse = options.refuse ?? forbidden;
	return {
		async onRequest({ request, endResponse }) {
			const origin = request.headers.get('origin');
			if (origin !== null) {
				const host = hostOf(origin);
				if (
					host === null ||
					(host !== hostOf(request.url) && !allowed.has(host))
				) {
					endResponse(await refuse(request));
					return;
				}
			}
			if (
				json &&
				request.method === 'POST' &&
				!(request.headers.get('content-type') ?? '').startsWith(
					'application/json',
				)
			) {
				endResponse(await refuse(request));
			}
		},
	};
}
