import type { OperatorAccounts } from './account';
import { OperatorError } from './errors';

/** `accounts`, each call refused with `ACCOUNTS_TIMEOUT` after `ms`. */
export function limitAccounts(
	accounts: OperatorAccounts,
	ms: number,
): OperatorAccounts {
	const within = async <T>(call: () => Promise<T>): Promise<T> => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const expired = new Promise<never>((_, reject) => {
			timer = setTimeout(
				() => reject(new OperatorError('ACCOUNTS_TIMEOUT')),
				ms,
			);
		});
		try {
			return await Promise.race([call(), expired]);
		} finally {
			clearTimeout(timer);
		}
	};
	return {
		active: (account) => within(() => accounts.active(account)),
		findByEmail: (email) => within(() => accounts.findByEmail(email)),
	};
}
