import { data, type ShouldRevalidateFunctionArgs } from 'react-router';
import { type ApiErrorLike, isApiErrorLike } from '../errors/api-error';
import type { ApiErrors } from '../errors/api-errors';
import { fetcherRefusal } from '../errors/fetcher-result';
import type { JsonActions } from '../errors/json-actions';
import { STEP_UP_REQUIRED } from '../session/step-up-codes';
import type {
	ConsentAnswer,
	ConsentBound,
	ConsentDecisionIntent,
} from './answer';
import { type ConsentBinding, consentBindingOf } from './binding';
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
	/** What the grant is bound to, when the page has a picker; never on a denial. */
	readonly bound?: ConsentBound | undefined;
}

export interface ConsentOptions<
	L extends string,
	Caller,
	Viewer,
	Pending extends object,
	Choice extends object = never,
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
	/**
	 * The caller that carries the request's session to the API. `binding`
	 * names the request this browser opened (the cookie `mcpRelay` set): put
	 * `binding.headers` on the API call so the server can check it.
	 */
	caller(request: Request, binding: ConsentBinding): Caller;
	/** `oauthRequest(id)`: the pending request, or `null` when the API has none. */
	find(id: string, caller: Caller): Promise<Pending | null | undefined>;
	/** `approveOAuthRequest(id, scopes, bound)`: `bound` is there when the page posted one. */
	approve(
		input: {
			readonly id: string;
			readonly scopes?: readonly string[];
			readonly bound?: ConsentBound;
		},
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
	/**
	 * What the page's picker offers to bind the grant to (the viewer's
	 * workspaces), loaded beside a pending request and answered as the
	 * loader's `choices`. Without it, `choices` is empty.
	 */
	choices?(caller: Caller, viewer: Viewer): Promise<readonly Choice[]>;
	/**
	 * Whether an approval must name what the grant is bound to: one without
	 * `bound` is then a 400. `false` by default. The API still checks the
	 * viewer may bind it there.
	 */
	readonly requireBound?: boolean;
	/**
	 * Whether a request this browser did not open is refused here: the id in
	 * the address must be the one the binding cookie names, else the loader
	 * answers the expired state (a 404) and the action an expired refusal,
	 * without asking the API. `false` by default, so an app that does not
	 * bind yet is unchanged; turn it on once `mcpRelay` sets the cookie.
	 */
	readonly requireBinding?: boolean;
	/** The header of `binding.headers`. Default `CONSENT_REQUEST_HEADER`. */
	readonly bindingHeader?: string;
	/**
	 * The app's public origin (`https://app.example`), the one given to
	 * `mcpRelay({ consent: { origin } })`: its scheme picks the binding
	 * cookie's name (`__Host-` over HTTPS, plain over HTTP), as it does for the
	 * relay that wrote it. Default: the request's own scheme, which is `http:`
	 * behind a proxy that ends TLS without a trusted `X-Forwarded-Proto`, so
	 * the cookie is not found and every consent reads as expired.
	 */
	readonly origin?: string;
}

export interface ConsentRoute<
	L extends string,
	Viewer,
	Pending extends object,
	Choice extends object = never,
> {
	/**
	 * The route's loader: the viewer, the pending request (`null` for an
	 * unknown one or none in the address, answered with a 404 so the page shows
	 * its expired state) and the picker's `choices` (empty without a pending
	 * request or a `choices` option). Never cached: it names a one-time
	 * request.
	 */
	loader(request: Request): Promise<
		ReturnType<
			typeof data<{
				pending: Pending | null;
				viewer: Viewer;
				choices: readonly Choice[];
			}>
		>
	>;
	/**
	 * The route's action: approves or denies the JSON `{ intent, id, scopes?,
	 * bound? }` and answers a `ConsentAnswer` for the page's fetcher.
	 */
	action(
		request: Request,
		language: L,
	): Promise<ConsentAnswer | ReturnType<typeof data<ConsentAnswer>>>;
}

const isStrings = (value: unknown): value is string[] =>
	Array.isArray(value) &&
	value.every((item) => typeof item === 'string' && item.length > 0);

const isText = (value: unknown): value is string =>
	typeof value === 'string' && value.length > 0;

// Kept twice: `react/use-consent.ts` has the page's copy, which drops what is
// no bound (a click event) where this one refuses it; `/oauth/react` shares
// no chunk with `/oauth` (src/pwa/boundary.spec.ts).
function boundOf(value: unknown): ConsentBound | undefined {
	if (value === undefined) return undefined;
	const { type, id } = (
		typeof value === 'object' && value !== null ? value : {}
	) as Record<string, unknown>;
	if (!isText(type) || !isText(id))
		throw data('Bad consent request', { status: 400 });
	return { type, id };
}

function inputOf(body: unknown, requireBound: boolean): ConsentInput {
	const raw = (typeof body === 'object' && body !== null ? body : {}) as Record<
		string,
		unknown
	>;
	const { intent, id, scopes } = raw;
	if (
		(intent !== 'approve' && intent !== 'deny') ||
		!isText(id) ||
		(scopes !== undefined && !isStrings(scopes))
	) {
		throw data('Bad consent request', { status: 400 });
	}
	// A denial binds nothing: what it carries is not read.
	if (intent === 'deny') return { intent, id, scopes };
	const bound = boundOf(raw['bound']);
	if (requireBound && bound === undefined)
		throw data('Bad consent request', { status: 400 });
	return { intent, id, scopes, bound };
}

/**
 * The server side of the screen where a viewer allows or denies an OAuth
 * client (`oauthRequest`, `approveOAuthRequest` and `denyOAuthRequest` of
 * `@softistx/janus-oauth/graphql`): a loader and an action for one route, the
 * GraphQL calls passed in. The page reads `useConsent`
 * (`@softistx/alxia-react-router/oauth/react`).
 *
 * With `choices`, the loader also answers what the page's picker offers
 * (the viewer's workspaces), and the page posts the one chosen as `bound`,
 * which `approve` passes on; `requireBound` refuses an approval without one.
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
	Choice extends object = never,
>(
	options: ConsentOptions<L, Caller, Viewer, Pending, Choice>,
): ConsentRoute<L, Viewer, Pending, Choice> {
	const notFound =
		options.notFound ?? ((error: ApiErrorLike) => error.status === 404);
	const stepUpCode = options.stepUpRequired ?? STEP_UP_REQUIRED;
	const origin = options.origin;
	if (
		origin !== undefined &&
		!(URL.canParse(origin) && /^https?:$/.test(new URL(origin).protocol))
	) {
		throw new TypeError(
			`oauthConsent: origin must be an http(s) origin, got "${origin}"`,
		);
	}

	const unbound = (id: string, binding: ConsentBinding) =>
		options.requireBinding === true && binding.requestId !== id;

	async function loader(request: Request) {
		const { viewer, headers: viewerHeaders } = await options.viewer(request);
		const headers = new Headers(viewerHeaders);
		headers.set('Cache-Control', 'no-store');
		const id = requestIdOf(new URL(request.url));
		let pending: Pending | null = null;
		let choices: readonly Choice[] = [];
		const binding = consentBindingOf(request, options.bindingHeader, origin);
		if (id && !unbound(id, binding)) {
			const caller = options.caller(request, binding);
			try {
				pending = (await options.find(id, caller)) ?? null;
			} catch (error) {
				if (!(isApiErrorLike(error) && notFound(error))) throw error;
			}
			if (pending && options.choices)
				choices = await options.choices(caller, viewer);
		}
		return data(
			{ pending, viewer, choices },
			pending ? { headers } : { status: 404, headers },
		);
	}

	async function action(request: Request, language: L) {
		options.json.requireJsonPost(request);
		const input = inputOf(
			await options.json.readJson(request),
			options.requireBound === true,
		);
		const about = { intent: input.intent, id: input.id } as const;
		const binding = consentBindingOf(request, options.bindingHeader, origin);
		if (unbound(input.id, binding)) {
			return data(
				{
					ok: false as const,
					...about,
					stepUp: false,
					expired: true,
					error: '',
				},
				{ status: 404 },
			);
		}
		const caller = options.caller(request, binding);
		try {
			const { redirectTo } =
				input.intent === 'approve'
					? await options.approve(
							{
								id: input.id,
								...(input.scopes && { scopes: input.scopes }),
								...(input.bound && { bound: input.bound }),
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
