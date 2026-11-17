import { expect, test } from 'bun:test';
import * as device from './device';

test('the client-safe entry exports the device helpers and no Node module', async () => {
	expect(Object.keys(device).sort()).toEqual([
		'describeDevice',
		'deviceKind',
		'parseDevice',
	]);
	const entry = await Bun.file(new URL('./device.ts', import.meta.url)).text();
	const source = await Bun.file(
		new URL('./request/describe-device.ts', import.meta.url),
	).text();
	// The entry only re-exports from the pure module, which imports nothing.
	expect(entry.match(/from '[^']+'/g)).toEqual([
		"from './request/describe-device'",
		"from './request/describe-device'",
	]);
	expect(source).not.toMatch(/\bimport\b|\brequire\(/);
});
