import { type ApiErrorLike, isApiErrorLike } from '../errors/api-error';
import { STEP_UP_REQUIRED } from '../session/step-up-codes';

/** What an app knows about one scope the API names. */
export interface GrantScopeInfo {
	/** The app's own i18n key for the scope (`read`, `write`, …). */
	readonly key?: string;
	/** What the scope lets the client do, for a card's tone and word. */
	readonly access?: 'read' | 'write';
}

/** One scope of a grant: the API's name and label, plus what the app's table knows of it. */
export interface GrantScope {
	readonly id: string;
	/** The API's own label: what shows when the app has no words for the scope. */
	readonly label: string;
	readonly key?: string;
	readonly access?: 'read' | 'write';
}

/** The least a grant must have (`OAuthConnectedApp` of `@nxgt/janus-oauth/graphql`). */
export interface GrantLike {
	readonly createdAt: string;
	readonly scopes: readonly { readonly name: string; readonly label: string }[];
}

/** A grant as `list` answers it: the scopes mapped, the rest as the API sent it. */
export type ListedGrant<G extends GrantLike> = Omit<G, 'scopes'> & {
	readonly scopes: readonly GrantScope[];
};

/** What `revoke` answers; a refusal other than these is thrown. */
export type RevokeResult =
	| { readonly status: 'revoked'; readonly id: string }
	/** The API no longer knows the grant: what the user wanted is done. */
	| { readonly status: 'already-revoked'; readonly id: string }
	/** The session is not confirmed lately: step up, then call `revoke` again. */
	| { readonly status: 'step-up'; readonly id: string };

export interface GrantsOptions<Ctx, G extends GrantLike> {
	/**
	 * The grants of the viewer (or, with a `ctx` that names it, of another
	 * account), in the order the API gives (oldest first).
	 */
	list(ctx: Ctx): Promise<readonly G[]>;
	/** The revoking mutation for one grant. */
	revoke(ctx: Ctx, id: string): Promise<unknown>;
	/** The scopes the app words itself, by the API's scope name. */
	readonly scopes?: Readonly<Record<string, GrantScopeInfo>>;
	/**
	 * Whether a refusal of `revoke` means the grant is unknown (revoked
	 * elsewhere). Default: a 404.
	 */
	notFound?(error: ApiErrorLike): boolean;
	/** The API's step-up code. Default `STEP_UP_REQUIRED`. */
	readonly stepUpRequired?: string;
}

export interface GrantsRoute<Ctx, G extends GrantLike> {
	/** The grants, newest first by `createdAt`, their scopes mapped. */
	list(ctx: Ctx): Promise<ListedGrant<G>[]>;
	/** Revokes one grant; see `RevokeResult`. */
	revoke(ctx: Ctx, id: string): Promise<RevokeResult>;
}

/** Newest first by `createdAt`, without touching the input. */
function newestFirst<T extends { createdAt: string }>(
	items: readonly T[],
): T[] {
	return [...items].sort(
		(a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
	);
}

/**
 * The server side of an account's connected apps (the OAuth grants of
 * `@nxgt/janus-oauth/graphql`): a sorted, mapped list for a loader and a
 * revoke step for an action, over the app's own GraphQL calls. `Ctx` is
 * whatever the app's functions need (a caller, a user id). The page's
 * step-up replay is `useStepUpReplay` (see the session guide).
 *
 * @example
 * const grants = oauthGrants({ list: (c) => connectedApps(c), revoke: (c, id) => revokeApp(c, id) });
 * export const loader = async ({ request }) => ({ apps: await grants.list(caller(request)) });
 */
export function oauthGrants<Ctx, G extends GrantLike>(
	options: GrantsOptions<Ctx, G>,
): GrantsRoute<Ctx, G> {
	const notFound =
		options.notFound ?? ((error: ApiErrorLike) => error.status === 404);
	const stepUpCode = options.stepUpRequired ?? STEP_UP_REQUIRED;
	const table = options.scopes ?? {};

	async function list(ctx: Ctx) {
		return newestFirst(await options.list(ctx)).map(
			// the cast: TypeScript cannot prove `{ ...G, scopes }` is `Omit<G, 'scopes'> & { scopes }` for a generic G
			(grant) =>
				({
					...grant,
					scopes: grant.scopes.map(({ name, label }) => {
						const info = Object.hasOwn(table, name) ? table[name] : undefined;
						return {
							id: name,
							label,
							...(info?.key !== undefined && { key: info.key }),
							...(info?.access !== undefined && { access: info.access }),
						};
					}),
				}) as ListedGrant<G>,
		);
	}

	async function revoke(ctx: Ctx, id: string): Promise<RevokeResult> {
		try {
			await options.revoke(ctx, id);
			return { status: 'revoked', id };
		} catch (error) {
			if (isApiErrorLike(error)) {
				if (error.code === stepUpCode) return { status: 'step-up', id };
				if (notFound(error)) return { status: 'already-revoked', id };
			}
			throw error;
		}
	}

	return { list, revoke };
}
