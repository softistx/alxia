/**
 * `@alxia/react-router/mcp`: the API's MCP and OAuth endpoints served on
 * the app's own origin, relayed to the API. Imports `@alxia/proxy` and
 * `@alxia/core` (`MCP_RELAY_PATHS`).
 */

export {
	CONSENT_COOKIE,
	CONSENT_COOKIE_PLAIN,
	CONSENT_PATH,
	CONSENT_REQUEST_HEADER,
} from '../oauth/binding';
export { type McpRelayOptions, mcpRelay } from './mcp-relay';
