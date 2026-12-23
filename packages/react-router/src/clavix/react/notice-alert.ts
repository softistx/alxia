import { Alert, Button, CopyValue } from '@softistx/material/components';
import { createElement, type ReactNode } from 'react';
import {
	type ClavixMessages,
	clavixMessages,
	splitReference,
} from '../messages';
import { type ClavixNotice, clavixToneOf } from '../notice';

export interface ClavixNoticeAlertProps {
	/** `landing`'s notice; `null` renders nothing. */
	readonly notice: ClavixNotice | null;
	/** `landing`'s `endSessionUrl`; the « also sign out of Clavix » link shows for a signed-out notice when it is set. */
	readonly endSessionUrl: string | null;
	/** The words, `clavixMessages.en` by default. */
	readonly messages?: ClavixMessages;
	readonly className?: string;
}

/**
 * The reference of a notice for material's `noticeReference` (`AuthCard`,
 * `AccountFrame`), or `undefined` when the notice has none. Use it when the
 * page is an `AuthCard`, which draws the reference itself; `ClavixNoticeAlert`
 * draws it already, so never pass both for one notice.
 */
export function clavixNoticeReferenceOf(
	notice: ClavixNotice | null,
): { readonly value: string } | undefined {
	return notice && 'reference' in notice && notice.reference
		? { value: notice.reference }
		: undefined;
}

function SignOutIcon(): ReactNode {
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
			d: 'M6 2H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M10.5 11 13.5 8l-3-3M13.5 8H6',
		}),
	);
}

function referenceLine(
	template: string,
	reference: string,
	copyLabel: string,
): ReactNode {
	const [before, after] = splitReference(template);
	return createElement(
		'span',
		null,
		before,
		createElement(CopyValue, {
			value: reference,
			size: 'inherit',
			label: copyLabel,
		}),
		after,
	);
}

/**
 * The sign-in page's notice as one material `Alert`, its tone from
 * `clavixToneOf`: the sentence, the support reference of a refusal (copyable)
 * and, after a sign-out, the link that also ends the session at Clavix.
 */
export function ClavixNoticeAlert({
	notice,
	endSessionUrl,
	messages = clavixMessages.en,
	className,
}: ClavixNoticeAlertProps): ReactNode {
	if (!notice) return null;
	const ref = clavixNoticeReferenceOf(notice);
	const signOut =
		notice.kind === 'signed-out' && endSessionUrl
			? createElement(
					Button,
					{ asChild: true, variant: 'tonal' },
					createElement(
						'a',
						{ href: endSessionUrl },
						createElement(SignOutIcon),
						messages.signOutOfProvider,
					),
				)
			: undefined;
	return createElement(
		Alert,
		{
			variant: clavixToneOf(notice),
			...(className ? { className } : {}),
			...(signOut ? { actions: signOut } : {}),
			description: messages[notice.kind],
		},
		// Alert draws its children under its description: why first, then the
		// reference to quote.
		ref
			? referenceLine(messages.reference, ref.value, messages.copyReference)
			: undefined,
	);
}
