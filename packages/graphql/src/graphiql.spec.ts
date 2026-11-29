/**
 * GraphiQL: by default in the serving app's dev alone, under a policy
 * that lets its own files load, and nothing else.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { type GraphQLOptions, graphql } from './graphql';

const schema = createSchema()({
	typeDefs: 'type Query { hello: String }',
	resolvers: { Query: { hello: () => 'world' } },
});
const html = { headers: { accept: 'text/html' } };

const served = (
	dev: boolean,
	ide?: GraphQLOptions<object, '/graphql'>['ide'],
) =>
	alxia({ dev }).plugin((app) =>
		graphql(app, { schema, ...(ide === undefined ? {} : { ide }) }),
	);

describe("graphql()'s ide", () => {
	test('by default, GraphiQL in dev, and no page outside it', async () => {
		const dev = await served(true).request('/graphql', html);
		expect(dev.headers.get('content-type')).toContain('text/html');
		expect(await dev.text()).toContain('GraphiQL');
		const deployed = await served(false).request('/graphql', html);
		expect(deployed.headers.get('content-type') ?? '').not.toContain(
			'text/html',
		);
	});

	test("ide: 'graphiql' serves it outside dev, ide: false not in dev", async () => {
		const forced = await served(false, 'graphiql').request('/graphql', html);
		expect(await forced.text()).toContain('GraphiQL');
		const off = await served(true, false).request('/graphql', html);
		expect(off.headers.get('content-type') ?? '').not.toContain('text/html');
	});
});

describe("GraphiQL's policy", () => {
	test('its own files alone, no third-party host, workers of its own origin at most, framed by no one', async () => {
		const page = await served(true).request('/graphql', html);
		const body = await page.text();
		expect(body).toMatch(/src="\?graphiql-asset=[\w.-]+\.js"/);
		expect(body).not.toContain('unpkg.com');
		const policy = page.headers.get('content-security-policy') ?? '';
		const directive = (name: string) =>
			policy.split('; ').find((part) => part.startsWith(`${name} `));
		expect(directive('script-src')).toBe("script-src 'self'");
		expect(directive('connect-src')).toBe("connect-src 'self'");
		// graxia-graphiql 0.4 allows no worker; 0.5 (GraphiQL 6) allows same-origin ones.
		expect(directive('worker-src')).toMatch(/^worker-src '(none|self)'$/);
		expect(directive('frame-ancestors')).toBe("frame-ancestors 'none'");
		expect(policy).not.toMatch(/https?:\/\//);
		const asset = body.match(/src="(\?graphiql-asset=[\w.-]+\.js)"/)?.[1];
		const file = await served(true).request(`/graphql${asset}`, html);
		expect(file.headers.get('content-type')).toContain('javascript');
	});
});
