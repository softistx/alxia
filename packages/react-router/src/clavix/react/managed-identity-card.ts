import {
	Avatar,
	Badge,
	Button,
	Description,
	DescriptionList,
	PanelCard,
} from '@softistx/material/components';
import { createElement, type ReactNode } from 'react';
import {
	type ClavixAccountMessages,
	clavixAccountMessages,
	clavixAccountUrl,
	httpUrlOf,
} from '../account';

/** A read-only row of `ManagedIdentityCard` for something done in Clavix. */
export type ClavixAccountRow = 'password' | 'deletion';

export interface ManagedIdentityCardProps {
	readonly name: string | null | undefined;
	readonly email: string | null | undefined;
	/**
	 * The `email_verified` claim. `false` shows a warning badge beside the
	 * e-mail, on its own line when there is no room; no badge without an e-mail,
	 * nor when left out.
	 */
	readonly emailVerified?: boolean | undefined;
	/**
	 * Read-only rows saying what is managed in Clavix, in the order given, each
	 * once. None by default.
	 */
	readonly rows?: readonly ClavixAccountRow[] | undefined;
	/** The picture's address; the initials of `name` show without it. */
	readonly picture?: string | null;
	/** The issuer (`CLAVIX_ISSUER`); the « Manage in Clavix » action is left out when `clavixAccountUrl` gives `null`. */
	readonly issuer: string | null | undefined;
	/** The words, `clavixAccountMessages.en` by default. */
	readonly messages?: ClavixAccountMessages;
	/**
	 * The address the action opens, for an app that links another account page
	 * (one its API returns). `clavixAccountUrl(issuer)` by default; it must be
	 * an absolute `http:` or `https:` address, else the action is left out.
	 */
	readonly href?: string | null;
	readonly className?: string;
}

function ExternalIcon(): ReactNode {
	return createElement(
		'svg',
		{
			'aria-hidden': true,
			focusable: false,
			viewBox: '0 0 16 16',
			width: 14,
			height: 14,
			fill: 'none',
			stroke: 'currentColor',
			strokeWidth: 1.5,
			strokeLinecap: 'round',
			strokeLinejoin: 'round',
		},
		createElement('path', {
			d: 'M9 2h5v5M14 2 7.5 8.5M12 9.5V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3.5',
		}),
	);
}

function emailValue(email: string, badge: string): ReactNode {
	return createElement(
		'span',
		{ className: 'flex flex-wrap items-center gap-x-2 gap-y-1' },
		createElement('span', { className: 'min-w-0 break-words' }, email),
		createElement(Badge, { variant: 'soft', tone: 'warning' }, badge),
	);
}

/**
 * The account page's card for an app whose identity lives in Clavix: name,
 * e-mail and picture read-only (no Edit), one tonal action to the hosted
 * account page in a new tab, and a muted line saying where they change.
 * The avatar sits above the name and e-mail until the card is 24rem wide, then
 * beside them. The app scans `@softistx/material` alone, so keep to classes it
 * ships.
 */
export function ManagedIdentityCard({
	name,
	email,
	emailVerified,
	rows = [],
	picture,
	issuer,
	messages = clavixAccountMessages.en,
	href: given,
	className,
}: ManagedIdentityCardProps): ReactNode {
	const href =
		given === undefined ? clavixAccountUrl(issuer) : httpUrlOf(given);
	const who = name || email || undefined;
	const fallback = clavixAccountMessages.en;
	const action = href
		? createElement(
				Button,
				{ asChild: true, variant: 'tonal' },
				createElement(
					'a',
					{ href, target: '_blank', rel: 'noopener noreferrer' },
					messages.manage,
					createElement(ExternalIcon),
					createElement(
						'span',
						{ className: 'sr-only' },
						` (${messages.opensInNewTab})`,
					),
				),
			)
		: undefined;
	return createElement(
		PanelCard,
		{
			title: messages.title,
			...(className ? { className } : {}),
			...(action ? { actions: action } : {}),
		},
		createElement(
			'div',
			{ className: '@container flex flex-col gap-4' },
			createElement(
				'div',
				{ className: 'flex flex-col gap-4 @sm:flex-row @sm:items-center' },
				createElement(Avatar, {
					...(picture ? { src: picture } : {}),
					...(who ? { name: who } : {}),
					alt: '',
					className: 'size-14',
				}),
				createElement(
					'div',
					{ className: 'min-w-0 flex-1' },
					createElement(
						DescriptionList,
						{ maxColumns: 2 },
						createElement(Description, {
							label: messages.name,
							value: name || messages.empty,
						}),
						createElement(Description, {
							label: messages.email,
							value:
								email && emailVerified === false
									? emailValue(
											email,
											messages.emailUnverified ?? fallback.emailUnverified,
										)
									: email || messages.empty,
						}),
						...[...new Set(rows)].map((row) =>
							createElement(Description, {
								key: row,
								label: messages[row] ?? fallback[row],
								value: messages.managedInClavix ?? fallback.managedInClavix,
							}),
						),
					),
				),
			),
			createElement(
				'p',
				{ className: 'text-muted-foreground text-sm' },
				messages.managed,
			),
		),
	);
}
