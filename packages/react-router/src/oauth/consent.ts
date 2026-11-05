import { data, type ShouldRevalidateFunctionArgs } from 'react-router';
import { type ApiErrorLike, isApiErrorLike } from '../errors/api-error';
import type { ApiErrors } from '../errors/api-errors';
import { fetcherRefusal } from '../errors/fetcher-result';
import type { JsonActions } from '../errors/json-actions';
import { STEP_UP_REQUIRED } from '../session/step-up-codes';
import type { ConsentAnswer, ConsentDecisionIntent } from './answer';
import { followableRedirect, requestIdOf } from './model';

/** Where a decided request sends the browser, as `OAuthDecision` of `@softistx/janus-oauth/graphql` has it. */
export interface ConsentRedirect {
	readonly redirectTo: string;
}

/** The decision a page posted, once checked. */
export interface ConsentInput {
	readonly intent: ConsentDecisionIntent;
	readonly id: string;
	/** The scopes allowed; all the asked ones when absent. */
	readonly scopes?: readonly string[] | undefined;
}

export interface ConsentOptions<
	L extends string,
	Caller,
	Viewer,
	Pending extends object,
> {
	/** The app's `jsonActions()`: the same-site and JSON checks of the action. */
	readonly json: Pick<JsonActions, 'readJson' | 'requireJsonPost'>;
	/** The app's `createApiErrors()`: words the refusals. */
	readonly errors: Pick<ApiErrors<L>, 'apiRefusal'>;
	/**
	 * The signed-in viewer, or a thrown redirect to sign in that comes back to
	 * this very address, request id included (`SessionFlow.signInRedirect`
	 * does). `headers` are added to the answer (a refreshed session cookie).
	 */
	viewer(
		request: Request,
	): Promise<{ readonly viewer: Viewer; readonly headers?: HeadersInit }>;
	/** The caller that carries the request's session to the API. */
	caller(request: Request): Caller;
	/** `oauthRequest(id)`: the pending request, or `null` when the API has none. */
	find(id: string, caller: Caller): Promise<Pending | null | undefined>;
	/** `approveOAuthRequest(id, scopes)`. */
	approve(
		input: { readonly id: string; readonly scopes?: readonly string[] },
		caller: Caller,
	): Promise<ConsentRedirect>;
	/** `denyOAuthRequest(id)`. */
	deny(
		input: { readonly id: string },
		caller: Caller,
	): Promise<ConsentRedirect>;
	/**
	 * Whether an API refusal means the request is unknown, decided, lapsed or
	 * not the viewer's (the API cannot tell which). Default: a 404.
	 */
	notFound?(error: ApiErrorLike): boolean;
	/** The API's step-up code. Default `STEP_UP_REQUIRED`. */
	stepUpRequired?: string;
}

export interface ConsentRoute<
	L extends string,
	Viewer,
	Pending extends object,
> {
	/**
	 * The route's loader: the viewer and the pending request (`null` for an
	 * unknown one or none in the address, answered with a 404 so the page shows
	 * its expired state). Never cached: it names a one-time request.
	 */
	loader(
		request: Request,
	): Promise<
		ReturnType<typeof data<{ pending: Pending | null; viewer: Viewer }>>
	>;
	/**
	 * The route's action: approves or denies the JSON `{ intent, id, scopes? }`
	 * and answers a `ConsentAnswer` for the page's fetcher.
	 */
	action(
		request: Request,
		language: L,
	): Promise<ConsentAnswer | ReturnType<typeof data<ConsentAnswer>>>;
}

const isStrings = (value: unknown): value is string[] =>
	Array.isArray(value) &&
	value.every((item) => typeof item === 'string' && item.length > 0);

function inputOf(body: unknown): ConsentInput {
	const raw = (typeof body === 'object' && body !== null ? body : {}) as Record<
		string,
		unknown
	>;
	const { intent, id, scopes } = raw;
	if (
		(intent !== 'approve' && intent !== 'deny') ||
		typeof id !== 'string' ||
		id.length === 0 ||
		(scopes !== undefined && !isStrings(scopes))
	) {
		throw data('Bad consent request', { status: 400 });
	}
	return { intent, id, scopes };
}

/**
 * The server side of the screen where a viewer allows or denies an OAuth
 * client (`oauthRequest`, `approveOAuthRequest` and `denyOAuthRequest` of
 * `@softistx/janus-oauth/graphql`): a loader and an action for one route, the
 * GraphQL calls passed in. The page reads `useConsent`
 * (`@alxia/react-router/oauth/react`).
 *
 * @example
 * const consent = oauthConsent({ json, errors, viewer, caller, find, approve, deny });
 * export const loader = ({ request }) => consent.loader(request);
 * export const action = ({ request }) => consent.action(request, language);
 */
export function oauthConsent<
	L extends string,
	Caller,
	Viewer,
	Pending extends object,
>(
	options: ConsentOptions<L, Caller, Viewer, Pending>,
): ConsentRoute<L, Viewer, Pending> {
	const notFound =
		options.notFound ?? ((error: ApiErrorLike) => error.status === 404);
	const stepUpCode = options.stepUpRequired ?? STEP_UP_REQUIRED;

	async function loader(request: Request) {
		const { viewer, headers: viewerHeaders } = await options.viewer(request);
		const headers = new Headers(viewerHeaders);
		headers.set('Cache-Control', 'no-store');
		const id = requestIdOf(new URL(request.url));
		let pending: Pending | null = null;
		if (id) {
			try {
				pending = (await options.find(id, options.caller(request))) ?? null;
			} catch (error) {
				if (!(isApiErrorLike(error) && notFound(error))) throw error;
			}
		}
		return data(
			{ pending, viewer },
			pending ? { headers } : { status: 404, headers },
		);
	}

	async function action(request: Request, language: L) {
		options.json.requireJsonPost(request);
		const input = inputOf(await options.json.readJson(request));
		const about = { intent: input.intent, id: input.id } as const;
		const caller = options.caller(request);
		try {
			const { redirectTo } =
				input.intent === 'approve'
					? await options.approve(
							{
								id: input.id,
								...(input.scopes && { scopes: input.scopes }),
							},
							caller,
						)
					: await options.deny({ id: input.id }, caller);
			const next = followableRedirect(redirectTo);
			if (!next) {
				throw new Error('The API answered a redirect that is not an address');
			}
			return { ok: true as const, ...about, redirectTo: next };
		} catch (error) {
			const code = isApiErrorLike(error) ? error.code : undefined;
			const { message, status } = fetcherRefusal(
				options.errors,
				error,
				language,
			);
			const stepUp = code === stepUpCode;
			const expired = isApiErrorLike(error) && !stepUp && notFound(error);
			return data(
				{
					ok: false as const,
					...about,
					stepUp,
					expired,
					error: stepUp || expired ? '' : message,
				},
				{ status },
			);
		}
	}

	return { loader, action };
}

/**
 * `shouldRevalidate` of the consent route: never reload after a decision.
 * The decision spends the request, so the loader would answer "expired"
 * while the browser is on its way to the client's callback. Any other change
 * (another `request_id`, a navigation) reloads as usual.
 */
export function consentShouldRevalidate({
	formMethod,
	defaultShouldRevalidate,
}: Pick<
	ShouldRevalidateFunctionArgs,
	'formMethod' | 'defaultShouldRevalidate'
>): boolean {
	return formMethod ? false : defaultShouldRevalidate;
}
