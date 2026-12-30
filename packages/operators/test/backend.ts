import type { AccountKey } from '../src/account';
import type { Context } from '../src/context';
import type { Operators } from '../src/create-operators';
import type { LogEvent, LogFilter, LogPage, LogQuery } from '../src/log/event';
import type { Settings, testPorts } from './ports';

/** What a spec can do in a store's own transaction. */
export type Work = <Tx>(context: Context<Tx>, tx: Tx) => Promise<void>;

/** One store, on an empty database. */
export interface Backend {
	log: {
		prepare(): Promise<void>;
		record(event: LogEvent): Promise<void>;
		page(query?: LogQuery): Promise<LogPage>;
		count(filter?: LogFilter): Promise<number>;
	};
	create(settings: Settings): Operators;
	limits(
		settings: Settings,
	): Pick<Context<unknown>, 'invitationTtlMs' | 'cooldownMs' | 'maxPending'>;
	/** Runs `work` in one transaction, rolled back when it throws. */
	transaction(settings: Settings, work: Work): Promise<void>;
	/** The invitations as stored, each with its `endedAt`. */
	storedInvitations(): Promise<{ endedAt: unknown }[]>;
}

/** Operators over `backend`, with every port observable. */
export function harness(
	backend: Backend,
	observed: ReturnType<typeof testPorts>,
	audit: Settings['audit'],
	patch: Partial<Settings>,
) {
	const { ports, sent, register, advance } = observed;
	const options: Settings = { ...ports, audit, ...patch };
	const operators = backend.create(options);
	return {
		...observed,
		options,
		operators,
		log: backend.log,
		storedInvitations: () => backend.storedInvitations(),
		/** A second instance over the same database, as another process would be. */
		another: (): Operators => backend.create(options),
		/** A second instance with other ports. */
		create: (other: Partial<Settings>): Operators =>
			backend.create({ ...options, ...other }),
		limits: (other: Partial<Settings> = {}) =>
			backend.limits({ ...options, ...other }),
		transaction: (work: Work) => backend.transaction(options, work),
		/** The first owner, granted as the server command does. */
		async owner(name = 'ada') {
			const made = register(name);
			const operator = await operators.grant({
				email: made.email,
				role: 'owner',
			});
			return { account: made, operator };
		},
		/** Invites `name`, accepts, and moves past the cooldown. */
		async join(
			by: AccountKey,
			name: string,
			role: 'owner' | 'admin' | 'viewer',
		) {
			const made = register(name);
			await operators.invite(by, { email: made.email, role });
			const operator = await operators.accept(
				sent.at(-1)?.token as string,
				made,
			);
			advance(61_000);
			return { account: made, operator };
		},
	};
}

export type Harness = ReturnType<typeof harness>;
