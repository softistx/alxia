import { describe, expect, it } from 'bun:test';
import { type Harness, stores } from '../test/harness';
import { GRANT_USAGE, operatorsGrant, parseGrantArgs } from './grant-command';

describe('parseGrantArgs', () => {
	it('reads the address and the role, owner by default', () => {
		expect(parseGrantArgs(['--email', 'a@example.com'])).toEqual({
			email: 'a@example.com',
			role: 'owner',
		});
		expect(
			parseGrantArgs(['--role', 'viewer', '--email', 'a@example.com']),
		).toEqual({ email: 'a@example.com', role: 'viewer' });
	});

	it('refuses anything else', () => {
		for (const argv of [
			[],
			['--email'],
			['--role', 'owner'],
			['--email', 'a@example.com', '--role', 'root'],
			['--email', 'a@example.com', '--force', 'yes'],
		]) {
			expect(parseGrantArgs(argv)).toBeNull();
		}
	});
});

describe.each(stores)('operatorsGrant on $name', ({ setup }) => {
	const run = async (argv: string[], operators: Harness['operators']) => {
		const lines: string[] = [];
		const code = await operatorsGrant(argv, {
			operators,
			print: (line) => lines.push(line),
		});
		return { code, lines };
	};

	it('grants, and grants again without a second operator', async () => {
		const { operators, register, log } = await setup();
		const { email } = register('ada');
		expect((await run(['--email', email], operators)).code).toBe(0);
		expect((await run(['--email', email], operators)).code).toBe(0);
		expect(await operators.list()).toHaveLength(1);
		expect((await log.page()).items).toHaveLength(2);
	});

	it('answers 1 with the refusal, 2 with the usage and 0 for help', async () => {
		const { operators } = await setup();
		expect(await run(['--email', 'no@example.com'], operators)).toEqual({
			code: 1,
			lines: ['Refused: ACCOUNT_NOT_FOUND'],
		});
		expect(await run([], operators)).toEqual({
			code: 2,
			lines: [GRANT_USAGE],
		});
		expect((await run(['--help'], operators)).code).toBe(0);
	});

	it('lets another failure through', async () => {
		const operators = {
			grant: async () => {
				throw new Error('down');
			},
		};
		await expect(
			operatorsGrant(['--email', 'a@example.com'], {
				operators,
				print: () => {},
			}),
		).rejects.toThrow('down');
	});
});
