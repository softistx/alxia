import { z } from 'zod';

/** The two kinds of inquiry a page can send. */
export type InquiryKind = 'demo' | 'contact';

export const INQUIRY_KINDS = ['demo', 'contact'] as const;
export const LANGUAGES = ['fr', 'en'] as const;
export type InquiryLanguage = (typeof LANGUAGES)[number];
export const DEMO_SIZES = [
	'1-10',
	'11-50',
	'51-200',
	'201-1000',
	'1000+',
] as const;
export const CONTACT_REASONS = ['question', 'partnership', 'press'] as const;

/** Longest message accepted, in characters. */
export const MAX_MESSAGE_LENGTH = 5000;

// A line break in a name or an address would split a mail header.
const noControl = (value: string) =>
	![...value].some((c) => c < ' ' || c === '\u007f');

const line = (max: number) =>
	z.string().trim().min(1).max(max).refine(noControl);

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

const message = z.string().trim().max(MAX_MESSAGE_LENGTH);

export const demoSchema = z.object({
	name: line(200),
	email,
	organisation: line(200),
	size: z.enum(DEMO_SIZES),
	message: message.optional(),
	language: z.enum(LANGUAGES),
});

export const contactSchema = z.object({
	name: line(200),
	email,
	reason: z.enum(CONTACT_REASONS),
	message: message.min(1),
	language: z.enum(LANGUAGES),
});

export type DemoInquiry = z.infer<typeof demoSchema>;
export type ContactInquiry = z.infer<typeof contactSchema>;

export type InquiryOf<K extends InquiryKind> = K extends 'demo'
	? DemoInquiry
	: ContactInquiry;

export const schemas = { demo: demoSchema, contact: contactSchema } as const;
