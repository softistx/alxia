/**
 * `@softistx/alxia-react-router/pwa/react`: the hooks of an installable app's page.
 * `react` is its only import (an optional peer of the package), and what it
 * shares with `/pwa` is a chunk of that entry.
 */

export {
	compareVapidKeys,
	derivePushStatus,
	type PushFacts,
	type PushPermission,
	type PushStatus,
	urlBase64ToBytes,
	type VapidKeyMatch,
} from './push-status';
export { useOnline } from './use-online';
export {
	type PushSubscriptionJson,
	type PushSubscriptionState,
	usePushStatus,
	usePushSubscription,
} from './use-push-subscription';
export {
	type ServiceWorkerOptions,
	useServiceWorker,
} from './use-service-worker';
export { updateNotice, useUpdateNotice } from './use-update-notice';
