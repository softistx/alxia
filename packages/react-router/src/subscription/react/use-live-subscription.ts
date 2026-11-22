import type { GraphQLDocument } from '@softistx/graphql-client';
import { useSubscription } from '@softistx/graphql-client/react';
import { useEffect, useRef, useState } from 'react';
import { createLiveController, type LiveStatus } from './controller';

export type LiveControls = {
	/** Asks for the page's data to be read again (debounced). */
	revalidate: () => void;
};

export type UseLiveSubscriptionOptions<TEvent> = {
	/** Which thing an event is about. With `versionOf`, an event below the highest version seen for its key is dropped; an event with no key is never dropped. */
	keyOf?: ((event: TEvent) => string | null | undefined) | undefined;
	/** How new the event's state is. Leave out with `keyOf` for a stream whose every event is the whole state. */
	versionOf?: ((event: TEvent) => number) | undefined;
	/** Each fresh event, in order. The latest function is called. */
	onChange: (event: TEvent, controls: LiveControls) => void;
	/** Reads the page's data again (a loader, a refetch): at most once per window of 300 ms of quiet or 2 s, and after every reopen but the first. Leave out for a stream that needs no read. */
	revalidate?: (() => void) | undefined;
	/** Connects nothing while `true`. */
	skip?: boolean | undefined;
};

export type LiveSubscription = {
	status: LiveStatus;
	/** After a stop (`status === 'stopped'`): open the stream again. */
	retry: () => void;
	/** Asks for the page's data to be read again (debounced). */
	revalidate: () => void;
};

/**
 * A GraphQL subscription kept alive: reconnects with a growing wait (1 s to
 * 30 s), stops on a 401 or another refusal repeating cannot change, waits a
 * 429's `retryAfter`, drops events older than the highest version seen per
 * key, and reads the page again (debounced) after every reopen but the first,
 * since nothing is replayed. Pairs with `createSubscriptionProxy`.
 *
 * Needs `GraphQLProvider` above it.
 */
export function useLiveSubscription<TEvent, TVariables = Record<string, never>>(
	document: GraphQLDocument<TEvent, TVariables>,
	variables: TVariables,
	options: UseLiveSubscriptionOptions<TEvent>,
): LiveSubscription {
	const [status, setStatus] = useState<LiveStatus>('connecting');
	// What the controller calls is always the latest of these, without rebuilding it.
	const latest = useRef(options);
	latest.current = options;
	const restartRef = useRef<() => void>(() => {});
	const [controller] = useState(() => {
		const live = createLiveController<TEvent>({
			// No versionOf: no dedupe, every event is delivered.
			keyOf: (event) =>
				latest.current.versionOf ? latest.current.keyOf?.(event) : undefined,
			versionOf: (event) => latest.current.versionOf?.(event) ?? 0,
			restart: () => restartRef.current(),
			revalidate: () => latest.current.revalidate?.(),
			onStatus: setStatus,
			onChange: (event) =>
				latest.current.onChange(event, { revalidate: live.revalidate }),
		});
		return live;
	});
	const { restart } = useSubscription(
		document,
		...([
			variables,
			{
				skip: options.skip,
				onOpen: () => controller.open(),
				onData: (event: TEvent) => void controller.data(event),
				onError: (error: unknown) => controller.ended(error),
				onComplete: () => controller.ended(),
				onUnauthenticated: () => controller.unauthenticated(),
			},
		] as never),
	);
	restartRef.current = restart;
	useEffect(() => () => controller.dispose(), [controller]);
	return { status, retry: controller.retry, revalidate: controller.revalidate };
}
