/**
 * `@softistx/alxia-react-router/media`: `@softistx/alxia-media`'s routes served on the app's
 * own origin, relayed to the API as a resource route. It imports nothing
 * (web APIs only), so it adds no peer.
 */
export {
	type AccountPictureRelayOptions,
	accountPictureRelay,
} from './account-picture';
export type {
	MediaArgs,
	MediaHookResult,
	MediaKindLimit,
	MediaProxyOptions,
	MediaRefusal,
	MediaSuccess,
} from './options';
export { proxyMediaRead } from './read';
export { proxyMediaWrite } from './write';
