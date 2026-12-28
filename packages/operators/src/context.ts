import type { LogEvent } from './log/event';
import { once } from './once';
import type { OperatorsPorts } from './ports';
import type { Store } from './store/port';
import { limitAccounts } from './time-limit';

/** Where the rows and the log are kept. */
export interface Storage<Tx> {
	store: Store<Tx>;
	prepareLog: () => Promise<void>;
	/** Appends to the platform log in `tx`. */
	record: (event: LogEvent, tx: Tx) => Promise<void>;
}

/** What every operation is given: the ports, the limits, the store and the lock. */
export interface Context<Tx> extends OperatorsPorts {
	invitationTtlMs: number;
	cooldownMs: number;
	maxPending: number;
	store: Store<Tx>;
	record: Storage<Tx>['record'];
	ready: () => Promise<void>;
	/** `store.locked`, once the storage is ready. */
	locked: Store<Tx>['locked'];
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function createContext<Tx>(
	ports: OperatorsPorts,
	{ store, prepareLog, record }: Storage<Tx>,
): Context<Tx> {
	const ready = once(async () => {
		await prepareLog();
		await store.prepare();
	});
	return {
		...ports,
		accounts: limitAccounts(ports.accounts, ports.accountsTimeoutMs ?? 5000),
		invitationTtlMs: ports.invitationTtlMs ?? 7 * DAY_MS,
		cooldownMs: ports.cooldownMs ?? 60_000,
		maxPending: ports.maxPending ?? 500,
		store,
		record,
		ready,
		async locked(work) {
			await ready();
			return store.locked(work);
		},
	};
}
