/**
 * `@softistx/alxia-react-router/api-keys`: the server side of a user's API keys
 * (the credential an MCP client sends): `apiKeys`' list, create and revoke
 * over the app's own GraphQL calls. It may import `react-router`, `/errors`'
 * files and `/session`'s step-up code, nothing else. The page's step-up is
 * `useStepUpReplay` of `/session/react`.
 */
export {
	type ApiKeyLike,
	type ApiKeysOptions,
	type ApiKeysRoute,
	apiKeys,
	type CreatedApiKey,
	type CreateKeyAnswer,
	type RevokeKeyAnswer,
} from './api-keys';
