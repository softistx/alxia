import { describe, expect, it } from 'bun:test';
import { account, setup } from '../../test/harness';

describe('roleOf and list', () => {
	it('answers null and an empty list before anyone is an operator', async () => {
		const { operators } = setup();
		expect(await operators.roleOf(account('ada'))).toBeNull();
		expect(await operators.list()).toEqual([]);
	});

	it('lists oldest first', async () => {
		const { operators, owner, join, advance } = setup();
		const { account: ada } = await owner();
		advance(1000);
		await join(ada, 'bob', 'viewer');
		expect((await operators.list()).map((one) => one.subject)).toEqual([
			'ada',
			'bob',
		]);
		expect(await operators.roleOf(ada)).toBe('owner');
	});
});
