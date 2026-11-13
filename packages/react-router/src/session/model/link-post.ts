/** The refusal a promise-based auth form takes back: `form`, a wait, a field's word. */
export type LinkPostRefusal<F extends string = string> = {
	form?: string | undefined;
	retryAfter?: number | undefined;
} & { [K in F]?: string | undefined };

/** The request header that asks a link route for its redirects as data; `postLinkArgs` sends it. */
export const LINK_JSON_HEADER = 'x-alxia-link';

export interface LinkPostOptions {
	/** The `fetch` to use; the global one by default. */
	readonly fetch?: typeof fetch | undefined;
	/**
	 * Where a `{ redirect }` answer leads; `location.assign`, or
	 * `location.replace` when the answer says `replace` (the token page's
	 * entry must not stay in the history), by default.
	 */
	readonly navigate?:
		| ((location: string, how: { readonly replace: boolean }) => void)
		| undefined;
	/** The form's message for a failed call or an answer with no shape; English by default. */
	readonly unreachable?: string | undefined;
}

const text = (value: unknown): string | undefined =>
	typeof value === 'string' ? value : undefined;

const UNREACHABLE = 'Something went wrong. Try again.';

/**
 * Posts `body` as JSON to a link route (whose action runs through
 * `handingOver`) and maps the answer to a promise form's refusal:
 * `undefined` when it is accepted (`sent`, or a `{ redirect }` it follows),
 * else `{ form, retryAfter, ...fields }`, `fields` naming the `fieldErrors`
 * to carry over. A network failure or an answer with no shape is the form's
 * message, never a success.
 */
export async function postLinkArgs<const F extends string>(
	path: string,
	body: unknown,
	fields: readonly F[],
	options: LinkPostOptions = {},
): Promise<LinkPostRefusal<F> | undefined> {
	const send = options.fetch ?? fetch;
	const unreachable = options.unreachable ?? UNREACHABLE;
	let answer: Record<string, unknown> | undefined;
	let ok = false;
	try {
		const response = await send(path, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				[LINK_JSON_HEADER]: 'json',
			},
			body: JSON.stringify(body),
			credentials: 'same-origin',
		});
		ok = response.ok;
		const parsed: unknown = await response.json().catch(() => undefined);
		if (parsed && typeof parsed === 'object') {
			answer = parsed as Record<string, unknown>;
		}
	} catch {
		return { form: unreachable } as LinkPostRefusal<F>;
	}
	const redirect = text(answer?.['redirect']);
	if (ok && redirect !== undefined) {
		const replace = answer?.['replace'] === true;
		(
			options.navigate ??
			((to, how) =>
				how.replace
					? globalThis.location.replace(to)
					: globalThis.location.assign(to))
		)(redirect, { replace });
		return undefined;
	}
	if (ok && answer?.['sent'] === true) return undefined;
	const refusal: Record<string, string | number | undefined> = {
		form: text(answer?.['formError']),
		retryAfter:
			typeof answer?.['retryAfter'] === 'number'
				? answer['retryAfter']
				: undefined,
	};
	const errors = answer?.['fieldErrors'];
	if (errors && typeof errors === 'object') {
		for (const field of fields) {
			refusal[field] = text((errors as Record<string, unknown>)[field]);
		}
	}
	if (refusal['form'] === undefined && !fields.some((f) => refusal[f])) {
		refusal['form'] = unreachable;
	}
	return refusal as LinkPostRefusal<F>;
}

/** Requests a mail's link: posts `{ input: { email } }`; see {@link postLinkArgs}. */
export const postLinkRequest = (
	path: string,
	email: string,
	options?: LinkPostOptions,
) => postLinkArgs(path, { input: { email } }, ['email'], options);
