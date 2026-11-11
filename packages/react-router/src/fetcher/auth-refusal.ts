/**
 * What an auth route action answers when the page stays: a message, a wait,
 * a field's word. `sent` marks the answer that is not a refusal.
 */
export type AuthAnswer = {
	sent?: boolean | undefined;
	formError?: string | undefined;
	retryAfter?: number | undefined;
	fieldErrors?: Readonly<Record<string, string | undefined>>;
};

/**
 * The refusal an auth form or notice takes back from its `onSubmit`:
 * `form` (the message above the form), `retryAfter` (seconds to wait) and
 * the field's word under its own name.
 */
export type AuthRefusal<F extends string = string> = {
	form?: string | undefined;
	retryAfter?: number | undefined;
} & { [K in F]?: string | undefined };

/**
 * Maps a route action's answer to the refusal shape of an auth form.
 * `fields` lists the names to carry over from `fieldErrors`; any other field
 * error is left out. Returns `undefined` for an answer that is not a refusal
 * (`sent` is true), so `return authRefusal(answer, [...])` accepts the form.
 */
export function authRefusal<const F extends string>(
	answer: AuthAnswer,
	fields: readonly F[],
): AuthRefusal<F> | undefined {
	if (answer.sent) return undefined;
	const refusal: Record<string, string | number | undefined> = {
		form: answer.formError,
		retryAfter: answer.retryAfter,
	};
	for (const field of fields) refusal[field] = answer.fieldErrors?.[field];
	return refusal as AuthRefusal<F>;
}
