import { describe, expect, test } from 'bun:test';
import { publicUrlOf, rewritingFetch } from './api-url';
import { clavixMessages, clavixNoticeText } from './messages';
import { clavixNoticeOf, clavixToneOf } from './notice';
import {
	clavixRefusalOf,
	isSupportReference,
	needsReference,
	supportReference,
} from './refusal';

describe('clavixRefusalOf', () => {
	test.each([
		['provider-error', 'access_denied: the user said no', 'cancelled'],
		['provider-error', 'access_denied: tenant suspended', 'suspended'],
		['provider-error', 'server_error', 'provider'],
		['challenge-expired', '', 'expired'],
		['missing-challenge', '', 'expired'],
		['discovery-failed', '', 'down'],
		['par-failed', '', 'down'],
		['token-exchange-failed', '', 'down'],
		['state-mismatch', '', 'generic'],
		['invalid-id-token', '', 'generic'],
	] as const)('%s %s is %s', (code, message, kind) => {
		expect(clavixRefusalOf(code, message)).toBe(kind);
	});

	test('only a refusal the visitor cannot fix needs a reference', () => {
		expect(
			(
				[
					'cancelled',
					'suspended',
					'expired',
					'down',
					'provider',
					'generic',
				] as const
			).filter(needsReference),
		).toEqual(['suspended', 'provider', 'generic']);
	});
});

describe('supportReference', () => {
	test('is XXXX-XXXX without ambiguous characters', () => {
		for (let i = 0; i < 50; i++) {
			const ref = supportReference();
			expect(ref).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
			expect(isSupportReference(ref)).toBe(true);
		}
		expect(supportReference(() => new Uint8Array(8))).toBe('AAAA-AAAA');
		expect(isSupportReference('ab')).toBe(false);
		expect(isSupportReference(null)).toBe(false);
	});
});

describe('clavixNoticeOf', () => {
	const of = (query: string) => clavixNoticeOf(new URLSearchParams(query));

	test('reads the bounded set only', () => {
		expect(of('clavix-error=down')).toEqual({ kind: 'down', reference: null });
		expect(of('clavix-error=suspended&ref=ABCD-2345')).toEqual({
			kind: 'suspended',
			reference: 'ABCD-2345',
		});
		expect(of('clavix-error=<script>')).toBeNull();
		expect(of('clavix-error=generic&ref=<b>')).toEqual({
			kind: 'generic',
			reference: null,
		});
		expect(of('signed-out=1')).toEqual({ kind: 'signed-out' });
		expect(of('expired=1')).toEqual({ kind: 'session-expired' });
		expect(of('next=/x')).toBeNull();
	});

	test('a refusal wins over the other states', () => {
		expect(of('expired=1&clavix-error=cancelled')?.kind).toBe('cancelled');
	});

	test('tones', () => {
		expect(clavixToneOf({ kind: 'signed-out' })).toBe('info');
		expect(clavixToneOf({ kind: 'cancelled', reference: null })).toBe('info');
		expect(clavixToneOf({ kind: 'down', reference: null })).toBe('warning');
		expect(clavixToneOf({ kind: 'session-expired' })).toBe('warning');
		expect(clavixToneOf({ kind: 'generic', reference: 'ABCD-2345' })).toBe(
			'error',
		);
	});
});

describe('clavixNoticeText', () => {
	test('words a notice, with its reference line, in each language', () => {
		const notice = { kind: 'generic', reference: 'ABCD-2345' } as const;
		expect(clavixNoticeText(notice).reference).toBe(
			'Reference to quote to the support: ABCD-2345',
		);
		expect(clavixNoticeText(notice, clavixMessages.fr).reference).toContain(
			'ABCD-2345',
		);
		expect(clavixNoticeText({ kind: 'signed-out' }).reference).toBeNull();
		expect(
			clavixNoticeText({ kind: 'cancelled', reference: null }).reference,
		).toBeNull();
	});

	test('both languages word every key', () => {
		expect(Object.keys(clavixMessages.fr).sort()).toEqual(
			Object.keys(clavixMessages.en).sort(),
		);
	});
});

describe('the API addresses', () => {
	const seen: string[] = [];
	const base = async (url: string) => {
		seen.push(url);
		return new Response();
	};

	test('rewritingFetch maps the public address to the internal one and leaves the rest', async () => {
		const send = rewritingFetch(base, 'https://api.test/', 'http://api:3000');
		await send('https://api.test/graphql?a=1');
		await send('https://api.test');
		await send('https://api.test.evil/x');
		await send('https://id.test/token');
		expect(seen.splice(0)).toEqual([
			'http://api:3000/graphql?a=1',
			'http://api:3000',
			'https://api.test.evil/x',
			'https://id.test/token',
		]);
	});

	test('a prefix is kept', async () => {
		const send = rewritingFetch(
			base,
			'https://x.test/api',
			'http://api:3000/v1',
		);
		await send('https://x.test/api/graphql');
		expect(seen.splice(0)).toEqual(['http://api:3000/v1/graphql']);
	});

	test('publicUrlOf is the reverse', () => {
		expect(
			publicUrlOf(
				'http://api:3000/media/a',
				'http://api:3000',
				'https://api.test',
			),
		).toBe('https://api.test/media/a');
		expect(
			publicUrlOf('https://other/x', 'http://api:3000', 'https://api.test'),
		).toBe('https://other/x');
	});
});
