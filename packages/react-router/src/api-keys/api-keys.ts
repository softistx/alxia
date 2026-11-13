import { data } from 'react-router';
import { type ApiErrorLike, isApiErrorLike } from '../errors/api-error';
import type { ApiErrors } from '../errors/api-errors';
import { fetcherRefusal } from '../errors/fetcher-result';
import { newestFirst } from '../lists/newest-first';
import { STEP_UP_REQUIRED } from '../session/step-up-codes';

/** The least an API key must have: its id and when it was made. */
export interface ApiKeyLike {
	readonly id: string;
	readonly createdAt: string;
}

/** What the API answers a creation: the key, and its secret, shown this once. */
export interface CreatedApiKey<K extends ApiKeyLike> {
	readonly secret: string;
	readonly apiKey: K;
}

/** What `create` answers the page's fetcher (inside `data()`, `no-store`). */
export type CreateKeyAnswer<K extends ApiKeyLike> =
	| {
			readonly ok: true;
			readonly intent: 'create-key';
			/** The key's secret: the API shows it this once. */
			readonly secret: string;
			readonly apiKey: K;
	  }
	| {
			readonly ok: false;
			readonly intent: 'create-key';
			/** The session is not confirmed lately: the page steps up and posts again. */
			readonly stepUp: boolean;
			/** The worded refusal; empty for `stepUp`. */
			readonly error: string;
	  };

/** What `revoke` answers the page's fetcher. */
export type RevokeKeyAnswer =
	| {
			readonly ok: true;
			readonly intent: 'revoke-key';
			readonly id: string;
			/** The API no longer knew the key: what the user wanted is done. */
			readonly alreadyRevoked: boolean;
	  }
	| {
			readonly ok: false;
			readonly intent: 'revoke-key';
			readonly id: string;
			/** The session is not confirmed lately: the page steps up and posts again. */
			readonly stepUp: boolean;
			/** The worded refusal; empty for `stepUp`. */
			readonly error: string;
	  };

export interface ApiKeysOptions<
	L extends string,
	Ctx,
	K extends ApiKeyLike,
	Input,
> {
	/** The app's `createApiErrors()`: words the refusals. */
	readonly errors: Pick<ApiErrors<L>, 'apiRefusal'>;
	/** The keys the caller may see (`apiKeys`), in any order. */
	list(ctx: Ctx): Promise<readonly K[]>;
	/** `createApiKey(input)`: the key and its secret. */
	create(ctx: Ctx, input: Input): Promise<CreatedApiKey<K>>;
	/** `revokeApiKey(id)`. */
	revoke(ctx: Ctx, id: string): Promise<unknown>;
	/**
	 * Whether a refusal of `revoke` means the key is unknown (revoked
	 * elsewhere, expired and purged). Default: a 404.
	 */
	notFound?(error: ApiErrorLike): boolean;
	/** The API's step-up code. Default `STEP_UP_REQUIRED`. */
	readonly stepUpRequired?: string;
}

export interface ApiKeysRoute<
	L extends string,
	Ctx,
	K extends ApiKeyLike,
	Input,
> {
	/** The keys, newest first by `createdAt`, for a loader. */
	list(ctx: Ctx): Promise<K[]>;
	/**
	 * Creates a key, for an action: the answer holds the secret and is marked
	 * `Cache-Control: no-store`; a session not confirmed lately is `stepUp`.
	 */
	create(
		ctx: Ctx,
		input: Input,
		language: L,
	): Promise<ReturnType<typeof data<CreateKeyAnswer<K>>>>;
	/** Revokes a key, for an action: revoking one the API no longer knows is done, not an error. */
	revoke(
		ctx: Ctx,
		id: string,
		language: L,
	): Promise<ReturnType<typeof data<RevokeKeyAnswer>>>;
}

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

/**
 * The server side of a user's API keys (an MCP client's credential): a
 * sorted list for a loader, and a create and a revoke step for an action,
 * over the app's own GraphQL calls. `Ctx` is whatever those need (a
 * caller); `Input` is what the app's creation takes (a name, a lifetime, a
 * scope, what the key is bound to).
 *
 * A creation the API refuses for a session not confirmed lately answers
 * `stepUp: true`: the page opens the shared step-up and posts the same
 * creation again (`useStepUpReplay` of `/session/react`). The secret is in
 * the answer of that POST alone, marked `no-store`: the page shows it from
 * its fetcher and resets the fetcher once it is copied.
 *
 * @example
 * const keys = apiKeys({ errors, list: (c) => listKeys(c), create: (c, i) => createKey(c, i), revoke: (c, id) => revokeKey(c, id) });
 * export const loader = async ({ request }) => ({ keys: await keys.list(caller(request)) });
 * const { readJson } = jsonActions(); // `/errors`: the same-site check first
 * export const action = async ({ request }) => keys.create(caller(request), await readJson(request), language);
 */
export function apiKeys<L extends string, Ctx, K extends ApiKeyLike, Input>(
	options: ApiKeysOptions<L, Ctx, K, Input>,
): ApiKeysRoute<L, Ctx, K, Input> {
	const notFound =
		options.notFound ?? ((error: ApiErrorLike) => error.status === 404);
	const stepUpCode = options.stepUpRequired ?? STEP_UP_REQUIRED;

	/** A refusal of the API, worded for the page: `stepUp` with no message for the step-up code. */
	function refused(error: unknown, language: L) {
		const stepUp = isApiErrorLike(error) && error.code === stepUpCode;
		const { message, status } = fetcherRefusal(options.errors, error, language);
		return { stepUp, error: stepUp ? '' : message, status };
	}

	async function list(ctx: Ctx) {
		return newestFirst(await options.list(ctx));
	}

	async function create(ctx: Ctx, input: Input, language: L) {
		const intent = 'create-key' as const;
		try {
			const { secret, apiKey } = await options.create(ctx, input);
			return data<CreateKeyAnswer<K>>(
				{ ok: true, intent, secret, apiKey },
				{ headers: NO_STORE },
			);
		} catch (error) {
			const { stepUp, error: message, status } = refused(error, language);
			return data<CreateKeyAnswer<K>>(
				{ ok: false, intent, stepUp, error: message },
				{ status, headers: NO_STORE },
			);
		}
	}

	async function revoke(ctx: Ctx, id: string, language: L) {
		const about = { intent: 'revoke-key' as const, id };
		try {
			await options.revoke(ctx, id);
			return data<RevokeKeyAnswer>({
				ok: true,
				...about,
				alreadyRevoked: false,
			});
		} catch (error) {
			// step-up, then notFound, before the refusal is worded (as `oauthGrants` does)
			const stepUp = isApiErrorLike(error) && error.code === stepUpCode;
			if (!stepUp && isApiErrorLike(error) && notFound(error))
				return data<RevokeKeyAnswer>({
					ok: true,
					...about,
					alreadyRevoked: true,
				});
			const { error: message, status } = refused(error, language);
			return data<RevokeKeyAnswer>(
				{ ok: false, ...about, stepUp, error: message },
				{ status },
			);
		}
	}

	return { list, create, revoke };
}
