import { describe, expect, it } from 'bun:test';
import { account, stores } from '../../test/harness';

describe.each(stores)('roleOf and list on $name', ({ setup }) => {
	it('answers null and an empty list before anyone is an operator', async () => {
		const { operators } = await setup();
		expect(await operators.roleOf(account('ada'))).toBeNull();
		expect(await operators.list()).toEqual([]);
	});

	it('lists oldest first', async () => {
		const { operators, owner, join, advance } = await setup();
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
