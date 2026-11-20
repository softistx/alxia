/**
 * The factories this package exports, given uncalled: each throws where
 * it is declared, naming itself, rather than answering every request 500.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { telemetry } from './telemetry';

describe('given uncalled, a factory throws at declaration', () => {
	test('telemetry', () => {
		expect(() => alxia().use(telemetry as never)).toThrow(
			'use(): argument 1 looks like a factory (telemetry): call it, use(telemetry())',
		);
	});
});
