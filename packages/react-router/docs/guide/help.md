# Per-role flow docs and a help panel

An app documents, for each role, its flows screen by screen: what you see, what
you do, with a screenshot per step. The docs are Markdown files in the app's
repository, reviewed in pull requests and bundled at build time.
`@softistx/alxia-react-router/help` loads and validates them and answers the flows of the
screen the user is on, in the shape of the `HelpSheet` of `@softistx/material`.
`@softistx/alxia-react-router/help/check` is the check for the green bar.

`react` and `react-router` are the only imports of `/help`; `/help/check` reads
files and runs in Bun (or Node with TypeScript support for `routes.ts`), never in the page. Files in `docs/flows` that are not named `<name>.<lang>.md` are ignored by the loader and the check.

## The files

One flow per file, in `docs/flows/`, named `<name>.<lang>.md` (`editor.fr.md`,
`owner-members.en.md`). The language is the one in the name.

````md
---
id: editor-create-content
title: Create a post
roles: [editor, owner]
routes:
  - routes/posts.new
  - routes/posts.edit
captures:
  - step: 1
    name: new-post-form
    alt: The new post form, empty
  - step: 3
    name: post-saved
    alt: The post page after saving
---
You write a post and send it to review.

## Open the form

Click **New post** in the header.

## Write the post

Fill in the title and the body.

## Save

Press **Save**: the post is a draft until you submit it.
````

### Front-matter

| key | | |
| --- | --- | --- |
| `id` | required | lowercase words joined by `-`, `_` or `.`; unique per language |
| `title` | required | the flow's name in the panel |
| `roles` | required | the roles the flow is for, a list of strings (your own role names) |
| `routes` | required unless `overview: true` | the React Router **route ids** the flow covers: the file of the route without its extension (`routes/posts.new`), or its `id` in `routes.ts` |
| `overview` | optional | `true` for a role's overview: the flow shown when no flow covers the screen. It cites no route |
| `captures` | optional | a list of `{ step, name, alt }`: the 1-based step, the capture's base name, and its alt text (required) |

An unknown key is an error, so a typo does not go unnoticed. The front-matter is
a small YAML: `key: value`, inline lists (`[a, b]`), block lists and block lists
of maps as above, `"quoted"` or `'quoted'` strings and `# comments`. Quoting is
strict, as in `Bun.YAML.parse` and GitHub's front-matter view: a quote inside a
quoted value is escaped (`"say \"hi\""`, `'it''s'`) or replaced by a typographic
one (`“or”`); `alt: "A card with an "or" divider"` fails `help check` with its
file and line. Double-quoted values decode the YAML 1.2 escapes: `\0 \a \b \t \n \v \f \r \e \" \/ \\ \N \_ \L \P`, an escaped space, and `\xXX`, `\uXXXX` and `\UXXXXXXXX` (a code point up to U+10FFFF, surrogates excluded: write `\U0001F600` or the character, not `\uD83D\uDE00` halves alone); another escape is an error.

### Steps

The text before the first `##` is the flow's intro (`body`). Each `##` section
is a numbered step: its heading is the step's title and its Markdown the step's
body. A `##` inside a fenced code block is not a heading. A step has at most
one capture, and the Markdown is returned as written: the UI renders it.

### Captures

A capture is four WebP files in `docs/flows/captures/`, committed:

```
<name>.1440.light.webp   <name>.1440.dark.webp
<name>.360.light.webp    <name>.360.dark.webp
```

The panel picks the variant for the user's theme and width. The files are taken
by the flow's e2e spec, never generated at build time. A missing variant is an
error for the build and for the check.

## Loading, at build time

The two globs are written in the app, because Vite reads them statically. They
make the flows and the captures part of the bundle; `loadHelpFlows` parses and
validates them, once, at module level:

```ts no-check
// app/help.ts
import { loadHelpFlows } from '@softistx/alxia-react-router/help';

export const help = loadHelpFlows({
	docs: import.meta.glob('/docs/flows/*.md', {
		query: '?raw',
		import: 'default',
		eager: true,
	}),
	captures: import.meta.glob('/docs/flows/captures/*.webp', {
		query: '?url',
		import: 'default',
		eager: true,
	}),
	lang: 'fr',
	fallbackLang: 'en',
});
```

`lang` is the user's language; `fallbackLang` (default: none) fills the flow ids
a language has no file for, so keep a flow's `id` the same in every language.
Quote a title or alt text that contains ` #` (it starts a comment otherwise).
When a screen's flows are for roles the user does not have, `roles` is empty
and `otherRoles` lets the panel offer "see as…". `loadHelpFlows` throws a `FlowFormatError` on the first bad file,
and its message names the file and the line:

```
docs/flows/editor.fr.md:4: front-matter "roles" must be a list of non-empty strings, e.g. roles: [a, b]
```

`captures` maps each variant to its URL; Vite's `?url` gives a hashed asset, and
the images are fetched only when the panel shows a step.

## In the page: `useHelpFlows`

```tsx no-check
// app/components/help-panel.tsx
import { useHelpFlows } from '@softistx/alxia-react-router/help';
import { help } from '../help';

export function HelpPanel({ roles }: { roles: readonly string[] }) {
	const { flows, role, roles: tabs, allRoles, fallback } = useHelpFlows(help, { roles });
	return <pre>{JSON.stringify({ role, tabs, allRoles, fallback, flows: flows.length })}</pre>;
}
```

The hook reads `useMatches()`: a flow covers the screen when it cites the id of
any current match, so a flow can cite a layout. It returns:

| field | |
| --- | --- |
| `flows` | the flows covering the screen (`HelpFlow[]`: `id`, `title`, `roles`, `body`, `steps`, each step with `index`, `title`, `body` and `capture`). When no flow covers it, the roles' overviews |
| `fallback` | `true` when `flows` are the overviews |
| `roles` | the user's roles that have a flow in `flows`, in the order you passed them: the tabs |
| `role` | the tab to open first: the first of `roles`, `undefined` when none |
| `allRoles`, `otherRoles` | every role with a flow in `flows`, and those the user does not have: "see as…" |

A `capture` is `{ name, alt, light: { 360, 1440 }, dark: { 360, 1440 } }`, the
URLs of the four variants. `resolveHelp(help, routeIds, roles)` is the same
without React, for a loader or a test.

## The lazy panel: `HelpPanel`

`HelpPanel` is the help button with its sheet, loaded on the first open: the
flows (`load`, a dynamic import of `app/help.ts`) and the sheet's chunk
(`loadSheet`) come together, so the docs stay out of the shell's bundle. It is
headless (no UI library is a peer): the button and the sheet are yours, for
example `HelpButton` and `HelpSheet` of `@softistx/material`.

```tsx no-check
// app/components/help-panel.tsx
import { HelpPanel } from '@softistx/alxia-react-router/help';
import { toast } from './toast'; // your toast helper

// `language` and `roles` come from your session or loader data.
export function AppHelp({ language, roles }: { language: string; roles: string[] }) {
	return (
		<HelpPanel
			// app/help.ts exports `bundle`: { fr: loadHelpFlows({ …, lang: 'fr' }), en: … }
			load={() => import('../help').then((m) => m.bundle)}
			loadSheet={() => import('./help-sheet')}
			language={language}
			roles={roles}
			renderButton={({ onOpen, open, loading }) => (
				<button type="button" aria-expanded={open} aria-busy={loading} onClick={onOpen}>
					Help
				</button>
			)}
			onLoadError={() => toast.error('The help could not be loaded')}
		/>
	);
}
```

`./help-sheet` default-exports a component taking `HelpPanelSheetProps`:

```tsx no-check
// app/components/help-sheet.tsx
import type { HelpPanelSheetProps } from '@softistx/alxia-react-router/help';
import { HelpSheet } from '@softistx/material/components';

export default function Sheet({ help, roles, open, onOpenChange }: HelpPanelSheetProps) {
	return <HelpSheet open={open} onOpenChange={onOpenChange} flows={help.flows} roles={roles} />;
}
```

### Passing data to the sheet: `sheetProps`

The sheet often needs something only the screen knows (the current record, say,
to preselect a flow). `sheetProps` hands it over, typed by the sheet's own
props: `HelpPanel` is generic over the props of the sheet `loadSheet` resolves.
`sheetProps` is required when the sheet declares required props beyond
`HelpPanelSheetProps`, optional when all of them are optional, and not allowed
for a sheet without extras.

```tsx
// app/components/help-sheet.tsx
import type { HelpPanelSheetProps } from '@softistx/alxia-react-router/help';

export default function Sheet({
	help,
	open,
	onOpenChange,
	itemId,
}: HelpPanelSheetProps & { itemId: string }) {
	if (!open) return null;
	return (
		<aside aria-label="Help">
			<p>Help for item {itemId}</p>
			<p>{help.flows.length} flows</p>
			<button type="button" onClick={() => onOpenChange(false)}>
				Close
			</button>
		</aside>
	);
}
```

```tsx no-check
// app/components/help-panel.tsx
<HelpPanel
	load={() => import('../help').then((m) => m.bundle)}
	loadSheet={() => import('./help-sheet')}
	sheetProps={{ itemId }}
	/* language, roles, renderButton, onLoadError as above */
/>;
```

`sheetProps` follows every render (an open sheet sees the new value), and it
is spread first: it can never override `help`, `roles`, `open` or
`onOpenChange`. A type error on `sheetProps` means it does not match what the
sheet declares. No React context of your own is needed.

`help` is the flows of `language`, or of `fallbackLanguage` (default `en`). A
failure of either import (or a `loadSheet` module without a default export)
calls `onLoadError` once, closes the panel, and the next open retries; opening
twice while loading loads once. A throwing `load` counts too, and so does a
throwing `onLoadError`: the panel is never stuck. Nothing is reported after an
unmount. With no `roles` nothing is rendered. A bundle with neither `language`
nor `fallbackLanguage` leaves the button on `loading` (see
[troubleshooting](../troubleshooting.md)).

## The role guide: `useGuideRole`

`useGuideRole` holds the state of a role guide reader: the picked role (always
one of `roles`; a role that leaves the list falls back to the first) and the
PDF URL for it. The sheet, the role picker and the PDF reader are yours (it
takes no PDF library). `highestGuideRole(roles, order)` gives the role to open
on: the first of `order` (highest first) the viewer may read, else their first
role, and with `roles` empty the last of `order` (or a third `fallback`
argument).

```tsx no-check
import { highestGuideRole, useGuideRole } from '@softistx/alxia-react-router/help';

// `guideRoles` and `language` come from your session or loader data.
export function GuideReader({ guideRoles, language }: { guideRoles: string[]; language: string }) {
	const { role, roles, canPick, setRole, file } = useGuideRole({
		roles: guideRoles,
		initialRole: highestGuideRole(guideRoles, ['admin', 'author', 'learner']),
		guideUrl: (r) =>
			`/help/guide.pdf?role=${encodeURIComponent(r)}&lang=${encodeURIComponent(language)}`,
	});
	return (
		<>
			{canPick ? (
				<select value={role} onChange={(e) => setRole(e.target.value)}>
					{roles.map((id) => <option key={id}>{id}</option>)}
				</select>
			) : null}
			<MyPdfReader key={file} file={file} />
		</>
	);
}
```

## The coverage check

```
bunx alxia-react-router help check --ignore 'routes/api.*,routes/logout'
```

It reads `app/routes.ts` (the default export, awaited) and `docs/flows`, and
fails, with one line per problem, when:

- a **screen route** (a route with no children) is covered by no flow: neither it
  nor any layout above it is cited by one, as `useHelpFlows` shows a flow on every
  screen under a layout it cites. Cite a layout to cover its whole subtree
  (`routes: [routes/patients]`) instead of listing each leaf. Layouts are not
  screens themselves. `--ignore` lists the ids (`*` matches any run of characters) that
  need no flow: resource routes, redirects;
- a flow cites a **route that is not in the route config**;
- a flow cites a **capture** whose four WebP variants are not all there;
- a flow file does not parse, or an `--ignore` entry matches no route.

`--routes <file>` and `--flows <dir>` change the two paths. The same check is a
function, for a spec or a script:

```ts
import { checkHelp } from '@softistx/alxia-react-router/help/check';

const { ok, problems, flows, screens } = await checkHelp({ ignore: ['routes/api.*'] });
```

Options: `root` (default the current directory), `routes`, `flows`, `ignore` and
`config` (the route entries, instead of reading `routes`). It resolves to
`{ ok, problems, flows, screens }`: each problem is `{ kind, message }`, `kind`
being `uncovered-route`, `unknown-route`, `missing-capture`, `bad-flow` or
`unused-ignore`.

`routes.ts` is run as the CLI's own module (Bun), so it must not need Vite's
plugin context: `route()`, `index()`, `layout()` and `prefix()` are fine,
`flatRoutes()` is not. Pass `config` to `checkHelp` the routes you built another way.

Add it to the app's `verify` script, beside lint, typecheck and the tests.
