import { expect, test } from 'bun:test';
import * as device from './device';

test('the client-safe entry exports the device helpers and no Node module', async () => {
	expect(Object.keys(device).sort()).toEqual(['describeDevice', 'deviceKind', 'parseDevice']);
	const source = await Bun.file(new URL('./request/describe-device.ts', import.meta.url)).text();
	expect(source).not.toMatch(/\bimport\b|\brequire\(/);
});
