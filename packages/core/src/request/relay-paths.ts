/**
 * The paths a UI host's backend-for-frontend relays to its API so that an
 * MCP client finds the MCP server and its OAuth authorization server on
 * the UI's origin: one list, read by the relay (`@softistx/alxia-react-router/mcp`),
 * by the API that accepts those paths from the relay alone
 * (`requireProxySecret`), and by an app's deploy checks.
 */

/**
 * The OAuth endpoints a reverse proxy in front of the UI host rate-limits:
 * `/oauth/register` stores a client and `/oauth/authorize` may fetch a
 * client's metadata document, both for an anonymous caller. The consent
 * page (`/oauth/consent`) is the UI's own and is not among them.
 */
export const OAUTH_LIMITED_PATHS = [
	'/oauth/authorize',
	'/oauth/token',
	'/oauth/register',
	'/oauth/revoke',
] as const;

/**
 * Every path the UI host relays to the API: the MCP server, the four OAuth
 * endpoints of `OAUTH_LIMITED_PATHS`, and the two discovery documents, the
 * authorization server's metadata (RFC 8414) and the protected resource's
 * (RFC 9728).
 */
export const MCP_RELAY_PATHS = [
	'/mcp',
	...OAUTH_LIMITED_PATHS,
	'/.well-known/oauth-authorization-server',
	'/.well-known/oauth-protected-resource/mcp',
] as const;

/** One path of `MCP_RELAY_PATHS`. */
export type McpRelayPath = (typeof MCP_RELAY_PATHS)[number];

/** One path of `OAUTH_LIMITED_PATHS`. */
export type OAuthLimitedPath = (typeof OAUTH_LIMITED_PATHS)[number];
