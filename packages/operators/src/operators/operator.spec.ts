import { describe, expect, it } from 'bun:test';
import { account, setup } from '../../test/harness';

describe('require', () => {
	it('answers the operator whose role holds the permission', async () => {
		const { operators, owner } = setup();
		const { account: ada, operator } = await owner();
		expect(await operators.require(ada, 'manage')).toEqual(operator);
	});

	it('refuses a stranger, and the same subject from another issuer', async () => {
		const { operators, owner } = setup();
		await owner();
		await expect(operators.require(account('eve'), 'view')).rejects.toThrow(
			'FORBIDDEN',
		);
		await expect(
			operators.require(
				account('ada', { issuer: 'https://other.example' }),
				'view',
			),
		).rejects.toThrow('FORBIDDEN');
	});
});
