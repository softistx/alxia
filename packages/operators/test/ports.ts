import type { Account, AccountKey } from '../src/account';
import type { LogEvent } from '../src/log/event';
import type { InvitationMessage, OperatorsPorts } from '../src/ports';

export function account(name: string, patch: Partial<Account> = {}): Account {
	return {
		issuer: 'https://id.example',
		subject: name,
		email: `${name}@example.com`,
		emailVerified: true,
		name,
		...patch,
	};
}

/** What a spec may replace in a setup: the ports and the log writer. */
export type Settings = OperatorsPorts & {
	audit: {
		prepare(): Promise<void>;
		record(event: LogEvent, options?: object): Promise<void>;
	};
};

/** Every port, observable, and the clock the specs move. */
export function testPorts() {
	let now = Date.UTC(2030, 0, 1);
	const sent: InvitationMessage[] = [];
	const failures: { invitationId: string; error: string }[] = [];
	const tasks: Promise<void>[] = [];
	const disabled = new Set<string>();
	const accounts = new Map<string, Account>();
	const ports: OperatorsPorts = {
		clock: () => new Date(now),
		accounts: {
			active: async (key: AccountKey) => !disabled.has(key.subject),
			findByEmail: async (email) => accounts.get(email) ?? null,
		},
		mail: {
			invitation: async (message) => {
				sent.push(message);
			},
			failed: (failure) => {
				failures.push(failure);
			},
		},
		background: (task) => {
			tasks.push(task());
		},
	};
	return {
		ports,
		sent,
		failures,
		disabled,
		/** An account the grant command can find. */
		register(name: string, patch: Partial<Account> = {}) {
			const made = account(name, patch);
			accounts.set(made.email, made);
			return made;
		},
		advance: (ms: number) => {
			now += ms;
		},
		settled: () => Promise.all(tasks),
	};
}
