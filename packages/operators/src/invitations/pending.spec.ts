import { describe, expect, it } from 'bun:test';
import { setup } from '../../test/harness';

describe('pending', () => {
	it('lists what waits, expired included, oldest first, with no token', async () => {
		const { operators, owner, advance } = setup();
		const { account: ada } = await owner();
		await operators.invite(ada, { email: 'b@example.com', role: 'viewer' });
		advance(8 * 24 * 60 * 60 * 1000);
		await operators.invite(ada, { email: 'a@example.com', role: 'viewer' });
		const found = await operators.pending();
		expect(found.map((one) => one.email)).toEqual([
			'b@example.com',
			'a@example.com',
		]);
		expect(JSON.stringify(found)).not.toContain('token');
	});
});
