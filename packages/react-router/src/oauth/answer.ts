/** The decision of a consent screen, as the page posts it. */
export type ConsentDecisionIntent = 'approve' | 'deny';

/**
 * What a grant is bound to: the one workspace, account or tenant the viewer
 * chose in the consent page's picker, as janus stores it (`{ type, id }`).
 * A type only, as the answer is.
 */
export interface ConsentBound {
	readonly type: string;
	readonly id: string;
}

/**
 * What the consent action answers a page's fetcher, and what the page's
 * `useConsent` reads. A type only: it is erased from both bundles.
 */
export type ConsentAnswer =
	| {
			readonly ok: true;
			readonly intent: ConsentDecisionIntent;
			readonly id: string;
			/** Where the browser goes next: the client's callback, an http(s) address. */
			readonly redirectTo: string;
	  }
	| {
			readonly ok: false;
			readonly intent: ConsentDecisionIntent;
			readonly id: string;
			/** The session is not confirmed lately: the page steps up and posts again. */
			readonly stepUp: boolean;
			/** The request is unknown, decided, lapsed or not the viewer's. */
			readonly expired: boolean;
			/** The worded refusal; empty for `stepUp` and `expired`. */
			readonly error: string;
	  };
