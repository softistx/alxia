import { useSyncExternalStore } from 'react';
import type { PushStatus } from './push-status';
import { pushStore } from './push-store';

export type { PushSubscriptionJson, PushSubscriptionState } from './push-store';

import type { PushSubscriptionState } from './push-store';

/**
 * The page's side of Web Push: the derived `status` and `subscribe` /
 * `unsubscribe`. Every call shares one state, so a card and a button agree.
 * It never prompts on mount; `subscribe` asks for permission only inside the
 * call, so wire it to a click. On the server and while hydrating the status is
 * `unsupported` and nothing touches `window`; the browser is read once
 * something is mounted, and again when the tab shows or the permission changes.
 */
export function usePushSubscription(): PushSubscriptionState {
	return useSyncExternalStore(
		pushStore.subscribe,
		pushStore.getSnapshot,
		pushStore.getServerSnapshot,
	);
}

/** Just the derived status, for a presentational opt-in card's `status` prop. */
export function usePushStatus(): PushStatus {
	return usePushSubscription().status;
}
