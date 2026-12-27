import { once } from './once';
import type { OperatorsOptions } from './ports';
import { createLocked, type Locked } from './store/locked';
import { createStore, type Store } from './store/store';
import { limitAccounts } from './time-limit';

/** What every operation is given: the ports, the limits, the store and the lock. */
export interface Context extends OperatorsOptions {
	invitationTtlMs: number;
	cooldownMs: number;
	maxPending: number;
	store: Store;
	ready: () => Promise<void>;
	locked: Locked;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function createContext(options: OperatorsOptions): Context {
	const store = createStore(options.db);
	const ready = once(async () => {
		await options.audit.prepare();
		await store.prepare();
	});
	return {
		...options,
		accounts: limitAccounts(
			options.accounts,
			options.accountsTimeoutMs ?? 5000,
		),
		invitationTtlMs: options.invitationTtlMs ?? 7 * DAY_MS,
		cooldownMs: options.cooldownMs ?? 60_000,
		maxPending: options.maxPending ?? 500,
		store,
		ready,
		locked: createLocked(options.client, store.lock, ready),
	};
}
