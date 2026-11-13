import { useRef, useState } from 'react';
import { useFetcher } from 'react-router';
import { useFetcherAnswer } from '../../fetcher/use-fetcher-answer';
import {
	type StepUpReplayOptions,
	useStepUpReplay,
} from '../../session/react/step-up';
import type {
	ConsentAnswer,
	ConsentBound,
	ConsentDecisionIntent,
} from '../answer';

/**
 * `bound` when it is one: `approve` given straight to `onClick` receives
 * the click event, which binds nothing.
 * Kept twice: `../consent.ts` has the server's copy, which refuses what this
 * one drops; `/oauth/react` shares no chunk with `/oauth`.
 */
function boundOf(value: unknown): ConsentBound | undefined {
	if (typeof value !== 'object' || value === null) return undefined;
	const { type, id } = value as { type?: unknown; id?: unknown };
	return typeof type === 'string' &&
		type !== '' &&
		typeof id === 'string' &&
		id !== ''
		? { type, id }
		: undefined;
}

export interface UseConsentOptions
	extends Pick<
		StepUpReplayOptions<ConsentDecisionIntent>,
		'request' | 'confirm'
	> {
	/**
	 * Where the browser goes once a decision lands. A hard navigation by
	 * default (`window.location.assign`): the callback is another site's.
	 * A parameter so a test can watch it.
	 */
	go?(url: string): void;
	/** The route whose action decides, when it is not the page's own. */
	action?: string;
}

/**
 * The decision of a consent screen, posted as JSON to the page's action
 * (`oauthConsent().action`). A session not confirmed lately opens the shared
 * step-up (`useStepUpReplay`, nothing spent) and the decision goes again by
 * itself; a decision that lands sends the browser to the client's callback
 * (`go`), and the card stays pending until the page is left. A request the
 * API no longer knows is `expired`; any other refusal is the `error`.
 *
 * `approve(bound)` posts what the page's picker chose (one of the loader's
 * `choices`), and the step-up's replay sends it again.
 *
 * @example
 * const { approve, deny, pending, expired, error, dialogProps } =
 * 	useConsent(request.id, { request: stepUpRequest, confirm: stepUpConfirm });
 * <Button onClick={() => approve({ type: 'tenant', id: chosen })}>Allow</Button>
 */
export function useConsent(
	requestId: string,
	{ go, action, request, confirm }: UseConsentOptions,
) {
	const fetcher = useFetcher<ConsentAnswer>({
		key: `oauth-consent-${requestId}`,
	});
	const busy = fetcher.state !== 'idle';
	const last = useRef<ConsentDecisionIntent | undefined>(undefined);
	// The picker's choice of the decision in flight, sent again by the replay.
	const lastBound = useRef<ConsentBound | undefined>(undefined);
	const [error, setError] = useState<string | undefined>(undefined);
	const [expired, setExpired] = useState(false);
	const [leaving, setLeaving] = useState(false);

	// Another request in the same mounted route starts from a clean card.
	const [shownFor, setShownFor] = useState(requestId);
	if (shownFor !== requestId) {
		setShownFor(requestId);
		setError(undefined);
		setExpired(false);
		setLeaving(false);
		last.current = undefined;
		lastBound.current = undefined;
	}

	const send = (intent: ConsentDecisionIntent) => {
		const bound = intent === 'approve' ? lastBound.current : undefined;
		return fetcher.submit(
			// a literal, not the `ConsentBound` interface: a JSON body needs an index signature
			bound
				? { intent, id: requestId, bound: { type: bound.type, id: bound.id } }
				: { intent, id: requestId },
			{
				method: 'post',
				encType: 'application/json',
				...(action ? { action } : {}),
			},
		);
	};

	const decide = (intent: ConsentDecisionIntent, bound?: unknown) => {
		if (busy || leaving) return;
		last.current = intent;
		lastBound.current = boundOf(bound);
		setError(undefined);
		void send(intent);
	};

	const latest = useFetcherAnswer(fetcher, (answer) => {
		if (!answer.ok) {
			if (answer.stepUp) return; // the dialog asks; `replay` sends again
			last.current = undefined;
			if (answer.expired) setExpired(true);
			else setError(answer.error);
			return;
		}
		setLeaving(true);
		(go ?? ((url) => window.location.assign(url)))(answer.redirectTo);
	});

	const stepUp = useStepUpReplay<ConsentDecisionIntent>({
		answer: latest,
		action: last.current,
		replay() {
			if (last.current) void send(last.current);
		},
		// A decision carries no one-time code: nothing was spent.
		spendsCode: () => false,
		request,
		confirm,
	});

	const { dialogProps } = stepUp;
	// `last` is a ref, but each write sits beside a state change or a fetcher
	// transition, so a render follows it.
	const pending = busy || leaving || dialogProps.open;
	return {
		/** Allows the client; `bound`, the picker's choice, binds the grant to it. */
		approve: (bound?: ConsentBound) => decide('approve', bound),
		deny: () => decide('deny'),
		/** What the card spins: the decision in flight, held until the page is left. */
		pending: pending ? (last.current ?? true) : (false as const),
		expired,
		error,
		/** The step-up dialog's props; cancelling it frees the card. */
		dialogProps: {
			...dialogProps,
			onCancel() {
				dialogProps.onCancel();
				last.current = undefined;
			},
		},
	};
}
