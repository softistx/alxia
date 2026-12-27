import { describe, expect, it } from 'bun:test';
import { once } from './once';

describe('once', () => {
	it('runs once for concurrent and later callers', async () => {
		let runs = 0;
		const run = once(async () => {
			runs += 1;
		});
		await Promise.all([run(), run()]);
		await run();
		expect(runs).toBe(1);
	});

	it('runs again after a failure', async () => {
		let runs = 0;
		const run = once(async () => {
			runs += 1;
			if (runs === 1) throw new Error('down');
		});
		await expect(run()).rejects.toThrow('down');
		await run().catch(() => {});
		await run();
		expect(runs).toBe(2);
	});
});
