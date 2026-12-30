import type { InquirySizes } from './context';
import type {
	ContactInquiry,
	InquiryLanguage,
	SizedDemoInquiry,
} from './schemas';

export function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

export interface Body {
	readonly text: string;
	readonly html: string;
}

type Row = readonly [label: string, value: string];

function table(rows: readonly Row[], message: string | undefined): Body {
	const text = [
		...rows.map(([label, value]) => `${label}: ${value}`),
		...(message ? ['', message] : []),
	].join('\n');
	const cells = rows
		.map(
			([label, value]) =>
				`<tr><th align="left">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`,
		)
		.join('');
	const note = message
		? `<p style="white-space:pre-wrap">${escapeHtml(message)}</p>`
		: '';
	return { text, html: `<table>${cells}</table>${note}` };
}

/** `Taille` and the code, or the app's label and its wording for the code. */
function sizeRow(code: string, sizes: InquirySizes | undefined): Row {
	return sizes ? [sizes.label, sizes.options[code] ?? code] : ['Taille', code];
}

export function demoBody(
	inquiry: SizedDemoInquiry,
	sizes?: InquirySizes,
): Body {
	return table(
		[
			['Nom', inquiry.name],
			['Email', inquiry.email],
			['Organisation', inquiry.organisation],
			sizeRow(inquiry.size, sizes),
			['Langue', inquiry.language],
		],
		inquiry.message,
	);
}

export const REASON_LABEL = {
	question: 'Question',
	partnership: 'Partenariat',
	press: 'Presse',
} as const;

export function contactBody(inquiry: ContactInquiry): Body {
	return table(
		[
			['Nom', inquiry.name],
			['Email', inquiry.email],
			['Motif', REASON_LABEL[inquiry.reason]],
			['Langue', inquiry.language],
		],
		inquiry.message,
	);
}

const ACK = {
	fr: {
		subject: (app: string) => `${app} : nous avons bien reçu votre message`,
		greeting: 'Bonjour,',
		body: 'Merci de nous avoir écrit. Nous avons bien reçu votre message et nous vous répondons dès que possible.',
		bye: "L'équipe",
		auto: 'Ceci est un accusé de réception automatique.',
	},
	en: {
		subject: (app: string) => `${app}: we received your message`,
		greeting: 'Hello,',
		body: 'Thank you for writing to us. We received your message and will get back to you as soon as we can.',
		bye: 'The team',
		auto: 'This is an automatic acknowledgment.',
	},
} as const;

export function ackMail(
	appName: string,
	language: InquiryLanguage,
): { subject: string; text: string; html: string } {
	const t = ACK[language];
	return {
		subject: t.subject(appName),
		text: [t.greeting, '', t.body, '', t.bye, t.auto].join('\n'),
		html: `<p>${escapeHtml(t.greeting)}</p><p>${escapeHtml(t.body)}</p><p>${escapeHtml(t.bye)}<br><small>${escapeHtml(t.auto)}</small></p>`,
	};
}
