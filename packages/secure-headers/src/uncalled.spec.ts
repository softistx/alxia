/**
 * The factories this package exports, given uncalled: each throws where
 * it is declared, naming itself, rather than answering every request 500.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { clearSiteData } from './clear-site-data';
import { pageHeaders } from './page';
import { secureHeaders } from './secure-headers';

describe('given uncalled, a factory throws at declaration', () => {
	test('secureHeaders', () => {
		expect(() => alxia().use(secureHeaders as never)).toThrow(
			'use(): argument 1 looks like a factory (secureHeaders): call it, use(secureHeaders())',
		);
	});

	test('clearSiteData', () => {
		expect(() => alxia().use(clearSiteData as never)).toThrow(
			'use(): argument 1 looks like a factory (clearSiteData): call it, use(clearSiteData())',
		);
	});

	test('pageHeaders', () => {
		expect(() => alxia().use(pageHeaders as never)).toThrow(
			'use(): argument 1 looks like a factory (pageHeaders): call it, use(pageHeaders())',
		);
	});
});
