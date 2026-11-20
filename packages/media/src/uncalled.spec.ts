/**
 * The factories this package exports, given uncalled: each throws where
 * it is declared, naming itself, rather than answering every request 500.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { mediaRoutes } from './routes';

describe('given uncalled, a factory throws at declaration', () => {
	test('mediaRoutes', () => {
		expect(() => alxia().plugin(mediaRoutes as never)).toThrow(/mediaRoutes/);
	});
});
