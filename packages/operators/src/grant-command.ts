import type { Operators } from './create-operators';
import { OperatorError } from './errors';
import { isRole, type Role } from './roles';

export const GRANT_USAGE = `Usage: operators-grant --email <address> [--role owner|admin|viewer]

Makes the account holding this address a platform operator (default role:
owner), or gives that operator the role. The account must exist, be enabled and
have verified the address. Safe to run again.`;

export interface GrantCommandDeps {
	operators: Pick<Operators, 'grant'>;
	/** Where the command writes, one line or block at a time. */
	print: (line: string) => void;
}

/** The arguments of the command, or `null` when they are not usable. */
export function parseGrantArgs(
	argv: readonly string[],
): { email: string; role: Role } | null {
	let email = '';
	let role: Role = 'owner';
	for (let i = 0; i < argv.length; i += 2) {
		const [flag, value] = [argv[i], argv[i + 1]];
		if (value === undefined) return null;
		if (flag === '--email') email = value.trim();
		else if (flag === '--role' && isRole(value)) role = value;
		else return null;
	}
	return email === '' ? null : { email, role };
}

/**
 * The first-operator command, for an application's own script: pass
 * `Bun.argv.slice(2)`. Answers the exit code: 0 done, 1 refused, 2 bad
 * arguments. Another failure (the database, a port) is thrown.
 */
export async function operatorsGrant(
	argv: readonly string[],
	{ operators, print }: GrantCommandDeps,
): Promise<0 | 1 | 2> {
	if (argv.includes('--help')) {
		print(GRANT_USAGE);
		return 0;
	}
	const input = parseGrantArgs(argv);
	if (input === null) {
		print(GRANT_USAGE);
		return 2;
	}
	try {
		const operator = await operators.grant(input);
		print(`Operator ${operator.id} has the role ${operator.role}.`);
		return 0;
	} catch (error) {
		if (!(error instanceof OperatorError)) throw error;
		print(`Refused: ${error.code}`);
		return 1;
	}
}
