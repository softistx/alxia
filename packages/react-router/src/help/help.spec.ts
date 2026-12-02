import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import {
	FlowFormatError,
	loadHelpFlows,
	parseFlow,
	resolveHelp,
	useHelpFlows,
} from './index';
import { parseYaml, YamlError } from './yaml';

const FLOW = `---
id: editor-create
title: Create content   # a comment
roles: [editor, "owner"]
routes:
  - routes/content.new
  - routes/content.edit
captures:
  - step: 1
    name: open-form
    alt: "The form, empty"
---
Intro text.

## Open the form

Click **New**.

\`\`\`flow
## not a step
\`\`\`

## Save
Press Save.
`;

const OVERVIEW = `---
id: editor-overview
title: Editor overview
roles: [editor]
overview: true
---
What an editor does.
`;

const variants = ['1440', '360'].flatMap((w) =>
	['light', 'dark'].map((t) => `/docs/flows/captures/open-form.${w}.${t}.webp`),
);
const captures = Object.fromEntries(variants.map((p) => [p, `/assets${p}`]));

function load(lang = 'en', extra: Record<string, string> = {}) {
	return loadHelpFlows({
		docs: {
			'/docs/flows/editor-create.en.md': FLOW,
			'/docs/flows/editor-create.fr.md': FLOW.replace(
				'Create content',
				'Créer',
			),
			'/docs/flows/editor.en.md': OVERVIEW,
			...extra,
		},
		captures,
		lang,
	});
}

describe('parseYaml', () => {
	test('maps, lists, lists of maps, quotes and comments', () => {
		expect(
			parseYaml(
				'a: 1\nb: \'x # y\'\nc: [1, "z"]\nd:\n  - k: v\n    n: true\n  - plain\n',
			),
		).toEqual({
			a: 1,
			b: 'x # y',
			c: [1, 'z'],
			d: [{ k: 'v', n: true }, 'plain'],
		});
	});
	test('names the line of a syntax error', () => {
		expect(() => parseYaml('a: 1\nnot a pair')).toThrow(
			/expected "key: value"/,
		);
	});
});

describe('parseYaml strict quoting', () => {
	test('refuses a bare double quote inside a double-quoted scalar', () => {
		expect(() => parseYaml('a: 1\nalt: "A card with an "or" divider"')).toThrow(
			/bare "/,
		);
		expect(() => parseYaml('alt: "x "y" z"', 5)).toThrow(YamlError);
	});
	test('refuses a lone single quote inside a single-quoted scalar', () => {
		expect(() => parseYaml("alt: 'it's'")).toThrow(/bare '/);
	});
	test('accepts escaped and doubled quotes', () => {
		expect(parseYaml('a: "say \\"hi\\""\nb: \'it\'\'s\'')).toEqual({
			a: 'say "hi"',
			b: "it's",
		});
	});
});

describe('parseYaml quotes and escapes', () => {
	test('an escaped quote does not end the scalar for a comment', () => {
		expect(parseYaml('a: "a \\" # b \\" c" # real')).toEqual({
			a: 'a " # b " c',
		});
	});
	test('an escaped quote does not end the scalar for a list comma', () => {
		expect(parseYaml('a: ["a \\", b", c]')).toEqual({ a: ['a ", b', 'c'] });
	});
	test("a doubled '' does not end a single-quoted scalar", () => {
		expect(parseYaml("a: 'it''s # x, y' # c\nb: ['p''q, r', s]")).toEqual({
			a: "it's # x, y",
			b: ["p'q, r", 's'],
		});
	});
	test('decodes \\u, \\n, \\t and \\\\; refuses an unknown escape', () => {
		expect(parseYaml('a: "\\u00e9\\n\\t\\\\"')).toEqual({ a: 'é\n\t\\' });
		expect(() => parseYaml('a: "\\q"')).toThrow(/unknown escape/);
	});
	test('decodes the YAML 1.2 escapes', () => {
		expect(
			parseYaml('a: "\\x41\\e\\a\\b\\f\\v\\N\\_\\L\\P\\U0001F600\\ \\\t"'),
		).toEqual({ a: 'A\x1b\x07\b\f\v\u0085\u00a0\u2028\u2029\u{1F600} \t' });
		expect(() => parseYaml('a: "\\x4"')).toThrow(/unknown escape/);
		expect(() => parseYaml('a: "\\U00110000"')).toThrow(/escape/);
	});
	test('refuses a lone surrogate, accepts a pair', () => {
		expect(() => parseYaml('a: "\\uD83D"')).toThrow(/surrogate/);
		expect(() => parseYaml('a: "\\U0000D83D"')).toThrow(/surrogate/);
		expect(() => parseYaml('a: "\\uDE00"')).toThrow(/surrogate/);
		expect(parseYaml('a: "\\uD83D\\uDE00"')).toEqual({ a: '\u{1F600}' });
	});
	test('refuses a backslash at the end of the scalar', () => {
		expect(() => parseYaml('a: "abc\\"')).toThrow(/unterminated escape/);
	});
	test('refuses a bare quote in an inline-list item', () => {
		expect(() => parseYaml('a: [ "a "b" ]')).toThrow(/bare "/);
	});
	test('a plain scalar may hold an apostrophe', () => {
		expect(parseYaml("alt: Can't stop")).toEqual({ alt: "Can't stop" });
	});
});

describe('parseFlow', () => {
	test('names the file and line of a bare quote in a capture alt', () => {
		const source = FLOW.replace(
			'alt: "The form, empty"',
			'alt: "A card with an "or" divider"',
		);
		const line = source.split('\n').findIndex((l) => l.includes('"or"')) + 1;
		expect(() => parseFlow(source, 'a.en.md')).toThrow(
			new RegExp(`^a\\.en\\.md:${line}: `),
		);
	});
	test('reads front-matter, steps (not inside fences) and captures', () => {
		const flow = parseFlow(FLOW, 'x/editor-create.en.md');
		expect(flow).toMatchObject({
			id: 'editor-create',
			title: 'Create content',
			roles: ['editor', 'owner'],
			routes: ['routes/content.new', 'routes/content.edit'],
			lang: 'en',
			overview: false,
			body: 'Intro text.',
			captures: [{ step: 1, name: 'open-form', alt: 'The form, empty' }],
		});
		expect(flow.steps.map((s) => s.title)).toEqual(['Open the form', 'Save']);
		expect(flow.steps[0]?.body).toContain('## not a step');
	});

	test.each([
		['no front-matter', '# hi', /must start with/],
		['no id', FLOW.replace('id: editor-create\n', ''), /"id" is required/],
		[
			'no roles',
			FLOW.replace('roles: [editor, "owner"]\n', ''),
			/"roles" is missing/,
		],
		[
			'no routes',
			FLOW.replace(/routes:\n {2}- .*\n {2}- .*\n/, ''),
			/"routes" lists/,
		],
		[
			'unknown key',
			FLOW.replace('title:', 'titel:'),
			/unknown front-matter key "titel"/,
		],
		['bad step', FLOW.replace('step: 1', 'step: 5'), /capture step 5/],
		[
			'no alt',
			FLOW.replace('    alt: "The form, empty"\n', ''),
			/needs an "alt"/,
		],
	])('refuses %s', (_name, source, message) => {
		expect(() => parseFlow(source, 'a.en.md')).toThrow(message);
		expect(() => parseFlow(source, 'a.en.md')).toThrow(FlowFormatError);
	});

	test('the file name must carry a language', () => {
		expect(() => parseFlow(FLOW, 'editor.md')).toThrow(/<role>.<lang>.md/);
	});
});

describe('loadHelpFlows', () => {
	test('keeps one language and resolves the four capture variants', () => {
		const help = load('fr');
		expect(help.flows.map((f) => f.title)).toEqual(['Créer']);
		const en = load('en');
		expect(en.roles).toEqual(['editor', 'owner']);
		expect(en.flows[0]?.steps[0]?.capture).toEqual({
			name: 'open-form',
			alt: 'The form, empty',
			light: {
				1440: '/assets/docs/flows/captures/open-form.1440.light.webp',
				360: '/assets/docs/flows/captures/open-form.360.light.webp',
			},
			dark: {
				1440: '/assets/docs/flows/captures/open-form.1440.dark.webp',
				360: '/assets/docs/flows/captures/open-form.360.dark.webp',
			},
		});
	});

	test('falls back to another language for the ids a language lacks', () => {
		const help = loadHelpFlows({
			docs: { '/f/a.en.md': FLOW, '/f/o.fr.md': OVERVIEW },
			captures,
			lang: 'fr',
			fallbackLang: 'en',
		});
		expect(help.flows.map((f) => f.lang).sort()).toEqual(['en', 'fr']);
	});

	test('a missing capture variant names the file', () => {
		expect(() =>
			loadHelpFlows({ docs: { '/f/a.en.md': FLOW }, captures: {}, lang: 'en' }),
		).toThrow(/open-form\.1440\.light\.webp is missing/);
	});

	test('a duplicate id in a language is refused', () => {
		expect(() => load('en', { '/docs/flows/other.en.md': OVERVIEW })).toThrow(
			/already used/,
		);
	});
});

describe('resolveHelp', () => {
	const help = load();
	test('flows for the matched route, the first user role preselected', () => {
		const answer = resolveHelp(
			help,
			['root', 'routes/content.new'],
			['owner', 'editor'],
		);
		expect(answer).toMatchObject({
			fallback: false,
			role: 'owner',
			roles: ['owner', 'editor'],
			allRoles: ['editor', 'owner'],
			otherRoles: [],
		});
		expect(answer.flows.map((f) => f.id)).toEqual(['editor-create']);
	});
	test('falls back to the overviews, and lists the roles the user lacks', () => {
		const answer = resolveHelp(help, ['root', 'routes/other'], ['publisher']);
		expect(answer.fallback).toBe(true);
		expect(answer.flows.map((f) => f.id)).toEqual(['editor-overview']);
		expect(answer).toMatchObject({
			roles: [],
			role: undefined,
			otherRoles: ['editor'],
		});
	});
});

describe('useHelpFlows', () => {
	test('reads the current matches', () => {
		const help = load();
		let seen: unknown;
		function Screen() {
			seen = useHelpFlows(help, { roles: ['editor'] });
			return null;
		}
		const router = createMemoryRouter(
			[
				{
					id: 'root',
					path: '/',
					children: [
						{ id: 'routes/content.new', path: 'new', Component: Screen },
					],
				},
			],
			{ initialEntries: ['/new'] },
		);
		renderToString(createElement(RouterProvider, { router }));
		expect(seen).toMatchObject({ fallback: false, role: 'editor' });
	});
});

test('inline maps in inline lists keep their commas', () => {
	expect(parseYaml('c: [{ step: 1, name: a }, { step: 2, name: b }]')).toEqual({
		c: [
			{ step: 1, name: 'a' },
			{ step: 2, name: 'b' },
		],
	});
});
