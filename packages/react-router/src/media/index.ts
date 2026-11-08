/**
 * `@alxia/react-router/media`: `@alxia/media`'s routes served on the app's
 * own origin, relayed to the API as a resource route. It imports nothing
 * (web APIs only), so it adds no peer.
 */
export type {
	MediaArgs,
	MediaKindLimit,
	MediaProxyOptions,
} from './options';
export { proxyMediaRead } from './read';
export { proxyMediaWrite } from './write';
