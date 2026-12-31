// Shared by the limit specs: an alxia context holding an address, and counting ports.

import { RouterContextProvider } from 'react-router';
import { alxiaContext } from '../../src/context';
import type {
	SignInLimit,
	SignInStep,
	SignInVerdict,
} from '../../src/oidc/limit';
import type { SessionCall, SessionLimit } from '../../src/oidc/session-limit';

/** The provider `reactRouter()` builds, for a visitor at `ip`. */
export function contextAt(ip: string | undefined): RouterContextProvider {
	const context = new RouterContextProvider();
	context.set(alxiaContext, { ip, route: '/*' });
	return context;
}

export interface Visit {
	readonly ip: string | undefined;
	readonly step: SignInStep;
}

/** A counter of `max` visits for each step and address, until `reset`. */
export function counter(
	max: number,
	retryAfterSeconds: number | undefined = 30,
) {
	const visits: Visit[] = [];
	const counts = new Map<string, number>();
	const limit: SignInLimit = {
		check(visit): SignInVerdict {
			visits.push(visit);
			const key = `${visit.step} ${visit.ip}`;
			const count = (counts.get(key) ?? 0) + 1;
			counts.set(key, count);
			return count <= max
				? { allowed: true }
				: { allowed: false, retryAfterSeconds };
		},
	};
	return { limit, visits, reset: () => counts.clear() };
}

export interface SessionVisit {
	readonly session: string;
	readonly call: SessionCall;
}

/** A counter of `max` calls for each session and kind of call, until `reset`. */
export function sessionCounter(max: number, retryAfterSeconds = 30) {
	const visits: SessionVisit[] = [];
	const counts = new Map<string, number>();
	const limit: SessionLimit = {
		check(visit): SignInVerdict {
			visits.push(visit);
			const key = `${visit.call} ${visit.session}`;
			const count = (counts.get(key) ?? 0) + 1;
			counts.set(key, count);
			return count <= max
				? { allowed: true }
				: { allowed: false, retryAfterSeconds };
		},
	};
	return { limit, visits, reset: () => counts.clear() };
}
