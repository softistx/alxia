# A user's API keys

An app whose users hand a credential to a tool (an MCP client, a script) lists
their API keys, creates one and revokes one. The API serves the calls; the
steps around them are the same in every app, so `@softistx/alxia-react-router/api-keys`
holds them: the list newest first, a creation whose secret is shown once and
never cached, a creation or a revocation refused for a session not confirmed
lately and posted again after the step-up, and a revocation of a key the API
no longer knows that counts as done. The page (the table, the form, the
words) stays yours.

It imports `react-router` and nothing else. The page's step-up is
`useStepUpReplay` of `@softistx/alxia-react-router/session/react`.

## The route's server side

`apiKeys` takes your GraphQL calls as functions, typed by your own generated
documents, and returns `list`, `create` and `revoke`:

```ts
// app/routes/account/keys.server.ts
import { apiKeys } from '@softistx/alxia-react-router/api-keys';

export const keys = apiKeys({
	errors, // your createApiErrors(...)
	list: async (caller: Caller) => (await execute(ApiKeysQuery, {}, caller)).apiKeys,
	create: async (caller, input: { name: string }) =>
		(await execute(CreateApiKeyMutation, { input }, caller)).createApiKey, // { secret, apiKey }
	revoke: (caller, id) => execute(RevokeApiKeyMutation, { id }, caller),
});
```

Each function receives the `ctx` you pass to the route's method (here a
caller, or `{ caller, userId }` for an admin's view of another account).
`create` returns `{ secret, apiKey }`; `apiKey` is whatever your list returns
and needs an `id` and a `createdAt` (an ISO date).

```ts
// app/routes/account/keys.tsx
import { data } from 'react-router';
import { alxiaOf } from '@softistx/alxia-react-router';
import { jsonActions } from '@softistx/alxia-react-router/errors';
import type { Route } from './+types/keys';
import { keys } from './keys.server';

export async function loader({ request }: Route.LoaderArgs) {
	const { viewer, headers } = await requireViewer(request);
	const list = await keys.list(sessionCaller(request));
	return data({ viewer, keys: list }, { headers: { ...headers, 'Cache-Control': 'no-store' } });
}

const { readJson } = jsonActions();

export async function action({ context, request }: Route.ActionArgs) {
	// the same-site check and the JSON content type, before the body is read
	const body = (await readJson(request)) as { intent?: string; id?: unknown; name?: unknown };
	const caller = sessionCaller(request);
	const { language } = alxiaOf(context);
	return body.intent === 'revoke-key'
		? keys.revoke(caller, String(body.id), language)
		: keys.create(caller, { name: String(body.name) }, language);
}
```

`apiKeys` reads no body: the action does, through `jsonActions()`'s
`readJson`, which refuses another site (403) and a body that is not JSON
before anything is created or revoked. Never read it with a bare
`request.json()`.

## What each step answers

```ts
import type { CreateKeyAnswer, RevokeKeyAnswer } from '@softistx/alxia-react-router/api-keys';
```

| Step | Answers | When |
| --- | --- | --- |
| `list(ctx)` | the keys, newest first by `createdAt` | always; the array you return is not changed |
| `create(ctx, input, language)` | `{ ok: true, intent: 'create-key', secret, apiKey }`, with `Cache-Control: no-store` | the API made the key |
| | `{ ok: false, intent: 'create-key', stepUp: true, error: '' }`, status of the refusal | the session is not confirmed lately (`STEP_UP_REQUIRED`) |
| | `{ ok: false, intent: 'create-key', stepUp: false, error }`, status of the refusal | any other refusal of the API, worded by `errors` in `language` |
| `revoke(ctx, id, language)` | `{ ok: true, intent: 'revoke-key', id, alreadyRevoked: false }` | the API revoked the key |
| | `{ ok: true, intent: 'revoke-key', id, alreadyRevoked: true }` | the API no longer knows the key (a 404, or what `notFound` accepts): what the user wanted is done |
| | `{ ok: false, intent: 'revoke-key', id, stepUp, error }`, status of the refusal | a step-up is due, or any other refusal |

A 401 and a failure that is not an API error (a network error, a bug) are
**thrown**, not answered: they go to your error boundary, as in the other
steps of this package.

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `errors` | `createApiErrors()` | required | Words the refusals; only `apiRefusal` is used |
| `list` | `(ctx) => Promise<readonly K[]>` | required | The caller's keys, in any order |
| `create` | `(ctx, input) => Promise<{ secret, apiKey }>` | required | The creation; `input` is whatever your form posts |
| `revoke` | `(ctx, id) => Promise<unknown>` | required | The revocation |
| `notFound` | `(error) => boolean` | a 404 | Which refusal of `revoke` means the key is unknown |
| `stepUpRequired` | `string` | `STEP_UP_REQUIRED` | The API's step-up code |

```ts
const keys = apiKeys({
	errors,
	list,
	create,
	revoke,
	// an API that words "unknown key" with a code rather than a 404
	notFound: (error) => error.code === 'api_key_not_found',
});
```

## The page

The secret is in the answer of the creation, once. The page shows it from its
fetcher, and resets the fetcher when the user has copied it: nothing keeps it
afterwards, and the answer is `no-store`. A step-up is replayed with
`useStepUpReplay`: the dialog opens on a `stepUp` answer, and the same
creation or revocation is posted again once the session is confirmed (see
[the session guide](session.md#usestepupreplay)).

```tsx
// app/routes/account/use-keys.ts
import { useRef } from 'react';
import { useFetcher } from 'react-router';
import type { CreateKeyAnswer, RevokeKeyAnswer } from '@softistx/alxia-react-router/api-keys';
import {
	confirmAnswerOf,
	requestAnswerOf,
	useStepUpReplay,
} from '@softistx/alxia-react-router/session/react';
import type { action as stepUpAction } from '../step-up'; // the route with `stepUp.route`

type Post = { intent: 'create-key'; name: string } | { intent: 'revoke-key'; id: string };

export function useKeys() {
	const fetcher = useFetcher<CreateKeyAnswer<{ id: string; createdAt: string }> | RevokeKeyAnswer>();
	const request = useFetcher<typeof stepUpAction>({ key: 'step-up-request' });
	const confirm = useFetcher<typeof stepUpAction>({ key: 'step-up-confirm' });
	const last = useRef<Post | null>(null);

	const post = (body: Post) => {
		last.current = body;
		void fetcher.submit(body, { method: 'post', encType: 'application/json' });
	};
	const toStepUp = (body: Record<string, unknown>) =>
		void request.submit(body, { method: 'post', action: '/step-up', encType: 'application/json' });

	const stepUp = useStepUpReplay({
		answer: fetcher.state === 'idle' ? fetcher.data : undefined,
		action: last.current ?? undefined,
		replay: () => {
			if (last.current) post(last.current);
		},
		request: {
			post: () => toStepUp({ intent: 'request-step-up' }),
			answer: requestAnswerOf(request.data),
			busy: request.state !== 'idle',
			reset: () => request.reset(),
		},
		confirm: {
			post: (fields) =>
				void confirm.submit(
					{ intent: 'confirm-step-up', ...fields },
					{ method: 'post', action: '/step-up', encType: 'application/json' },
				),
			answer: confirmAnswerOf(confirm.data),
			busy: confirm.state !== 'idle',
			reset: () => confirm.reset(),
		},
	});

	const answer = fetcher.state === 'idle' ? fetcher.data : undefined;
	const created = answer?.ok && answer.intent === 'create-key' ? answer : undefined;
	return {
		create: (name: string) => post({ intent: 'create-key', name }),
		revoke: (id: string) => post({ intent: 'revoke-key', id }),
		/** The new key's secret: show it once, then call `dismiss`. */
		secret: created?.secret,
		/** A refusal worded for the user; empty while a step-up is open. */
		error: answer && !answer.ok && !answer.stepUp ? answer.error : undefined,
		busy: fetcher.state !== 'idle',
		dismiss: () => fetcher.reset(),
		dialogProps: stepUp.dialogProps,
	};
}
```

The page passes `dialogProps` to your step-up dialog, shows `secret` in a
panel that says it will not be shown again, and calls `dismiss()` when the
user closes it. The table reads the loader's `keys`, which React Router
reloads after the action.

## The signatures

```ts
export function apiKeys<L extends string, Ctx, K extends ApiKeyLike, Input>(
	options: ApiKeysOptions<L, Ctx, K, Input>,
): ApiKeysRoute<L, Ctx, K, Input>;

interface ApiKeysRoute<L extends string, Ctx, K extends ApiKeyLike, Input> {
	list(ctx: Ctx): Promise<K[]>;
	create(ctx: Ctx, input: Input, language: L): Promise<DataWithResponseInit<CreateKeyAnswer<K>>>;
	revoke(ctx: Ctx, id: string, language: L): Promise<DataWithResponseInit<RevokeKeyAnswer>>;
}

interface ApiKeyLike {
	readonly id: string;
	readonly createdAt: string;
}
```

`ApiKeysOptions`, `ApiKeysRoute`, `ApiKeyLike`, `CreatedApiKey`,
`CreateKeyAnswer` and `RevokeKeyAnswer` are exported with `apiKeys`.

`apiKeys` does not check the viewer or the request: run your sign-in step
first, as the loader above does, and your same-site check on the action.
For an app that is also an OAuth server, the other credentials a user holds
are listed by `oauthGrants` ([the OAuth guide](oauth.md#connected-apps)).
