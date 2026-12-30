import { beforeAll, describe, expect, test } from 'bun:test';
import { Alert } from '@softistx/material/components';
import { Window } from 'happy-dom';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { clavixAccountMessages } from '../account';
import { clavixMessages } from '../messages';
import { type ClavixNotice, clavixToneOf } from '../notice';
import { ManagedIdentityCard } from './managed-identity-card';
import { ClavixNoticeAlert, clavixNoticeReferenceOf } from './notice-alert';

let win: Window;
beforeAll(() => {
	win = new Window({ url: 'https://app.test/' });
});

/** The markup parsed into a document, to query like a page. */
function dom(node: ReactNode) {
	const container = win.document.createElement('div');
	container.innerHTML = renderToStaticMarkup(node as never);
	return container;
}

const alert = (
	notice: ClavixNotice | null,
	endSessionUrl: string | null,
	extra = {},
) =>
	dom(
		createElement(ClavixNoticeAlert, {
			notice,
			endSessionUrl,
			messages: clavixMessages.en,
			...extra,
		}),
	);

describe('ClavixNoticeAlert', () => {
	test('renders nothing for null', () => {
		expect(alert(null, 'https://clavix.example.com/logout').innerHTML).toBe('');
	});

	test('signed-out: the sentence and the end-session link', () => {
		const out = alert(
			{ kind: 'signed-out' },
			'https://clavix.example.com/logout',
		);
		expect(out.textContent).toContain(clavixMessages.en['signed-out']);
		const link = out.querySelector('a');
		expect(link?.getAttribute('href')).toBe(
			'https://clavix.example.com/logout',
		);
		expect(link?.textContent).toBe(clavixMessages.en.signOutOfProvider);
	});

	test('signed-out without an end-session url: no link', () => {
		const out = alert({ kind: 'signed-out' }, null);
		expect(out.textContent).toContain(clavixMessages.en['signed-out']);
		expect(out.querySelector('a')).toBeNull();
	});

	test('the end-session link only follows a signed-out notice', () => {
		const out = alert(
			{ kind: 'session-expired' },
			'https://clavix.example.com/logout',
		);
		expect(out.textContent).toContain(clavixMessages.en['session-expired']);
		expect(out.querySelector('a')).toBeNull();
	});

	test.each([
		['cancelled', 'cancelled'],
		['suspended', 'suspended'],
		['expired', 'expired'],
		['down', 'down'],
		['provider', 'provider'],
		['generic', 'generic'],
	] as const)('a %s refusal says its sentence', (kind) => {
		const out = alert({ kind, reference: null }, null);
		expect(out.textContent).toContain(clavixMessages.en[kind]);
		expect(out.textContent).not.toContain('Reference to quote');
	});

	test('a refusal with a reference shows it, copyable, around the template', () => {
		const out = alert({ kind: 'provider', reference: 'AB12-CD34' }, null);
		expect(out.textContent).toContain('Reference to quote to the support: ');
		expect(out.textContent).toContain('AB12-CD34');
		expect(out.querySelector('button')).not.toBeNull();
	});

	test('a refusal says why before the reference to quote', () => {
		const text =
			alert({ kind: 'provider', reference: 'AB12-CD34' }, null).textContent ??
			'';
		const why = text.indexOf(clavixMessages.en.provider);
		expect(why).toBeGreaterThanOrEqual(0);
		expect(text.indexOf('AB12-CD34')).toBeGreaterThan(why);
	});

	test('the sign-out link has an icon, hidden from its name', () => {
		const icon = alert({ kind: 'signed-out' }, 'https://c.test/out')
			.querySelector('a')
			?.querySelector('svg');
		expect(icon?.getAttribute('aria-hidden')).toBe('true');
	});

	test('the reference copy button is named from the messages, in English and French', () => {
		for (const lang of ['en', 'fr'] as const) {
			const out = alert({ kind: 'provider', reference: 'AB12-CD34' }, null, {
				messages: clavixMessages[lang],
			});
			const button = out.querySelector('button');
			expect(button?.getAttribute('aria-label')).toBe(
				clavixMessages[lang].copyReference,
			);
		}
		expect(clavixMessages.fr.copyReference).toBe('Copier la référence');
	});

	test('speaks French', () => {
		const out = alert({ kind: 'signed-out' }, 'https://c.test/out', {
			messages: clavixMessages.fr,
		});
		expect(out.textContent).toContain(clavixMessages.fr['signed-out']);
		expect(out.querySelector('a')?.textContent).toBe(
			clavixMessages.fr.signOutOfProvider,
		);
	});

	test.each([
		{ kind: 'signed-out' },
		{ kind: 'session-expired' },
		{ kind: 'cancelled', reference: null },
		{ kind: 'suspended', reference: null },
		{ kind: 'expired', reference: null },
		{ kind: 'down', reference: null },
		{ kind: 'provider', reference: null },
		{ kind: 'generic', reference: null },
	] as ClavixNotice[])(
		'the variant of $kind is its clavixToneOf tone',
		(notice) => {
			const tone = clavixToneOf(notice);
			const html = renderToStaticMarkup(
				createElement(ClavixNoticeAlert, {
					notice,
					endSessionUrl: null,
				}) as never,
			);
			const reference = (t: string) =>
				renderToStaticMarkup(
					createElement(Alert, { variant: t as never }) as never,
				);
			// The alert's own root classes for this tone appear, those of the others do not.
			const classOf = (t: string) =>
				/class="([^"]*)"/.exec(reference(t))?.[1] ?? '';
			const root = /class="([^"]*)"/.exec(html)?.[1];
			expect(root).toBe(classOf(tone));
			for (const other of ['error', 'warning', 'info'].filter(
				(t) => t !== tone,
			)) {
				expect(root).not.toBe(classOf(other));
			}
		},
	);
});

describe('clavixNoticeReferenceOf', () => {
	test('is the value for AuthCard, or undefined', () => {
		expect(
			clavixNoticeReferenceOf({ kind: 'generic', reference: 'AB12-CD34' }),
		).toEqual({
			value: 'AB12-CD34',
		});
		expect(
			clavixNoticeReferenceOf({ kind: 'generic', reference: null }),
		).toBeUndefined();
		expect(clavixNoticeReferenceOf({ kind: 'signed-out' })).toBeUndefined();
		expect(clavixNoticeReferenceOf(null)).toBeUndefined();
	});
});

describe('ManagedIdentityCard', () => {
	const card = (props = {}) =>
		dom(
			createElement(ManagedIdentityCard, {
				name: 'Ada Lovelace',
				email: 'ada@example.com',
				issuer: 'https://clavix.example.com/',
				...props,
			}),
		);

	test('shows the name and the email, read-only', () => {
		const out = card();
		expect(out.textContent).toContain('Ada Lovelace');
		expect(out.textContent).toContain('ada@example.com');
		expect(out.textContent).toContain(clavixAccountMessages.en.managed);
		expect(out.querySelector('input, textarea, form')).toBeNull();
	});

	test('the details take the rest of the row, so the name does not wrap per character', () => {
		const row = card().querySelector('.gap-4 > .gap-4');
		const details = row?.lastElementChild;
		expect(details?.classList.contains('min-w-0')).toBe(true);
		expect(details?.classList.contains('flex-1')).toBe(true);
		expect(details?.textContent).toContain('Ada Lovelace');
	});

	test('the avatar is above the details in a narrow card, beside them in a wide one', () => {
		const row = card().querySelector('.gap-4 > .gap-4');
		const classes = row?.getAttribute('class')?.split(' ');
		expect(classes).toContain('flex-col');
		expect(classes).toContain('@sm:flex-row');
		expect(classes).toContain('@sm:items-center');
		expect(classes).not.toContain('items-center');
		expect(row?.parentElement?.classList.contains('@container')).toBe(true);
	});

	test('the account link opens a new tab, safely, with an accessible name', () => {
		const link = card().querySelector('a');
		expect(link?.getAttribute('href')).toBe(
			'https://clavix.example.com/account',
		);
		expect(link?.getAttribute('target')).toBe('_blank');
		expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
		expect(link?.textContent).toContain(clavixAccountMessages.en.manage);
		expect(link?.textContent).toContain(clavixAccountMessages.en.opensInNewTab);
		expect(link?.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
			'true',
		);
	});

	test.each([undefined, null, 'javascript:alert(1)', 'nope'])(
		'no action for the issuer %p',
		(issuer) => {
			expect(card({ issuer }).querySelector('a')).toBeNull();
		},
	);

	test('href replaces the issuer account page', () => {
		const link = card({
			href: 'https://clavix.example.com/security',
		}).querySelector('a');
		expect(link?.getAttribute('href')).toBe(
			'https://clavix.example.com/security',
		);
	});

	test('href works without an issuer', () => {
		const out = card({ issuer: null, href: 'http://localhost:3000/me' });
		expect(out.querySelector('a')?.getAttribute('href')).toBe(
			'http://localhost:3000/me',
		);
	});

	test.each([
		'javascript:alert(1)',
		'data:text/html,x',
		'//evil.test/x',
		'/account',
		'nope',
		'',
		null,
	])('no action for the href %p, whatever the issuer', (href) => {
		expect(card({ href }).querySelector('a')).toBeNull();
	});

	test('missing name and email show the empty word', () => {
		const out = card({ name: null, email: undefined });
		expect(out.textContent).toContain(clavixAccountMessages.en.empty);
	});

	test('speaks French', () => {
		const out = card({ messages: clavixAccountMessages.fr });
		expect(out.textContent).toContain(clavixAccountMessages.fr.managed);
		expect(out.querySelector('a')?.textContent).toContain(
			clavixAccountMessages.fr.manage,
		);
	});

	const labels = (out: ReturnType<typeof card>) =>
		[...out.querySelectorAll('dt')].map((dt) => dt.textContent);

	test('by default: name and email alone, no badge, no added row', () => {
		const out = card();
		const { en } = clavixAccountMessages;
		expect(labels(out)).toEqual([en.name, en.email]);
		expect(out.textContent).not.toContain(en.emailUnverified);
		expect(out.textContent).not.toContain(en.managedInClavix);
		expect(card({ emailVerified: true, rows: [] }).innerHTML).toBe(
			out.innerHTML,
		);
	});

	test('an unconfirmed email has a badge that wraps under it', () => {
		const out = card({ emailVerified: false });
		const row = out.querySelector('dd .flex-wrap');
		expect(row?.firstElementChild?.textContent).toBe('ada@example.com');
		expect(row?.lastElementChild?.textContent).toBe(
			clavixAccountMessages.en.emailUnverified,
		);
	});

	test('no badge without an email', () => {
		const out = card({ email: null, emailVerified: false });
		expect(out.textContent).not.toContain(
			clavixAccountMessages.en.emailUnverified,
		);
	});

	test.each(['password', 'deletion'] as const)(
		'the %s row says it is managed in Clavix',
		(row) => {
			const out = card({ rows: [row] });
			const { en } = clavixAccountMessages;
			expect(labels(out)).toEqual([en.name, en.email, en[row]]);
			expect(out.textContent).toContain(en.managedInClavix);
			expect(out.querySelector('input, textarea, form, button')).toBeNull();
		},
	);

	test('the rows keep the order given, each once', () => {
		const out = card({ rows: ['deletion', 'password', 'deletion'] });
		const { en } = clavixAccountMessages;
		expect(labels(out)).toEqual([en.name, en.email, en.deletion, en.password]);
	});

	test('the badge and the rows speak French', () => {
		const { fr } = clavixAccountMessages;
		const out = card({
			messages: fr,
			emailVerified: false,
			rows: ['password', 'deletion'],
		});
		for (const word of [
			fr.emailUnverified,
			fr.password,
			fr.deletion,
			fr.managedInClavix,
		])
			expect(out.textContent).toContain(word);
	});

	test('words an app left out show in English', () => {
		const { en } = clavixAccountMessages;
		const { title, name, email, empty, managed, manage, opensInNewTab } =
			clavixAccountMessages.fr;
		const out = card({
			messages: {
				title,
				name,
				email,
				empty,
				managed,
				manage,
				opensInNewTab,
			},
			emailVerified: false,
			rows: ['password', 'deletion'],
		});
		for (const word of [
			en.emailUnverified,
			en.password,
			en.deletion,
			en.managedInClavix,
		])
			expect(out.textContent).toContain(word);
	});
});

describe('the signed-out notice wording', () => {
	test('is short enough for one line on a phone', () => {
		expect(clavixMessages.en.signOutOfProvider).toBe('Leave Clavix');
		expect(clavixMessages.fr.signOutOfProvider).toBe('Quitter Clavix');
	});
});
