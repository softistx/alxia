import { connectMongo } from '@softistx/mongo';
import type { Account, AccountKey } from '../src/account';
import type { Operators } from '../src/create-operators';
import { createOperators } from '../src/mongo/create-operators';
import type { OperatorsOptions } from '../src/mongo/options';
import { createPlatformLog } from '../src/mongo/platform-log';
import type { InvitationMessage } from '../src/ports';

const connection = await connectMongo(Bun.env['MONGO_URI'] as string, {
	appName: 'operators-specs',
});
export const client = connection.client;

let databases = 0;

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

/** Operators on an empty database, with every port observable. */
export function setup(patch: Partial<OperatorsOptions> = {}) {
	databases += 1;
	const db = client.db(`operators_${process.pid}_${databases}`);
	let now = Date.UTC(2030, 0, 1);
	const clock = () => new Date(now);
	const sent: InvitationMessage[] = [];
	const failures: { invitationId: string; error: string }[] = [];
	const tasks: Promise<void>[] = [];
	const disabled = new Set<string>();
	const accounts = new Map<string, Account>();
	const log = createPlatformLog({ db, clock });
	const options: OperatorsOptions = {
		client,
		db,
		clock,
		audit: log,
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
		...patch,
	};
	const operators = createOperators(options);
	/** An account the grant command can find. */
	const register = (name: string, patched: Partial<Account> = {}) => {
		const made = account(name, patched);
		accounts.set(made.email, made);
		return made;
	};
	return {
		db,
		options,
		operators,
		log,
		sent,
		failures,
		disabled,
		register,
		/** A second instance over the same database, as another process would be. */
		another: (): Operators => createOperators(options),
		advance: (ms: number) => {
			now += ms;
		},
		settled: () => Promise.all(tasks),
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
			now += 61_000;
			return { account: made, operator };
		},
	};
}

/** Closes the client the specs share, before the server stops. */
export const closeTestClient = (): Promise<void> => connection.close();
