import { describe, expect, it } from 'bun:test';
import { limitAccounts } from './time-limit';

const never = () => new Promise<never>(() => {});
const key = { issuer: 'https://id.example', subject: 'ada' };

describe('limitAccounts', () => {
	it('passes answers and failures through', async () => {
		const accounts = limitAccounts(
			{
				active: async () => true,
				findByEmail: async () => {
					throw new RangeError('down');
				},
			},
			1000,
		);
		expect(await accounts.active(key)).toBe(true);
		await expect(accounts.findByEmail('a@b.example')).rejects.toThrow('down');
	});

	it('refuses a call that does not answer in time', async () => {
		const accounts = limitAccounts({ active: never, findByEmail: never }, 5);
		await expect(accounts.active(key)).rejects.toThrow('ACCOUNTS_TIMEOUT');
		await expect(accounts.findByEmail('a@b.example')).rejects.toThrow(
			'ACCOUNTS_TIMEOUT',
		);
	});
});
