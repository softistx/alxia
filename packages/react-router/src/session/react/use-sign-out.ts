import { useCallback, useState } from 'react';
import { useNavigation, useSubmit } from 'react-router';

/** Where `signInFlow`'s sign-out action is mounted unless the app says otherwise. */
export const SIGN_OUT_PATH = '/sign-out';

export interface SignOutOptions {
	/** The sign-out route (default `/sign-out`). */
	readonly action?: string;
	/**
	 * Runs before the post: clear the worker's caches, a local store. A
	 * rejection never keeps the user signed in: the sign-out goes on.
	 */
	readonly before?: () => Promise<unknown> | unknown;
	/**
	 * Where the user lands after signing in again: a path of this site. It
	 * is posted as `{ next }`, and the sign-out action redirects to the
	 * sign-in page with `?next=`. A path that leaves the site is not posted.
	 */
	readonly next?: string;
}

/** What a call of `signOut` may say. */
export interface SignOutCall {
	/** Overrides the hook's `next` for this call. */
	readonly next?: string;
}

/**
 * The JSON body to post: `{ next }` for a path of the site, `{}` otherwise.
 * This page imports nothing of the server's side, so it only keeps the
 * obvious shape (`/path`, not `//host` or `/\host`); `signIn.signOut` runs
 * `safeNext` on what arrives, and it is the guard that counts.
 */
export function signOutBody(next: string | undefined): { next?: string } {
	if (next === undefined) return {};
	const local = /^\/(?![/\\])/.test(next) && next.length <= 2000;
	return local && next !== '/' ? { next } : {};
}

/**
 * Runs `before`, then `submit`. A `before` that throws or rejects is
 * ignored, so a failed cleanup cannot keep a session alive.
 */
export async function signOutAfter(
	before: (() => Promise<unknown> | unknown) | undefined,
	submit: () => Promise<void> | void,
): Promise<void> {
	try {
		await before?.();
	} catch {
		// Signing out matters more than the cleanup.
	}
	await submit();
}

/**
 * The one way a page signs out, wherever the control is: posts `{}` (or `{ next }`) as JSON
 * to the sign-out route (same-origin and JSON only, as `signInFlow`'s action
 * requires). `busy` from the call until the navigation it starts has ended.
 */
export function useSignOut(options: SignOutOptions = {}): {
	signOut: (call?: SignOutCall) => void;
	busy: boolean;
} {
	const { action = SIGN_OUT_PATH, before, next } = options;
	const submit = useSubmit();
	const [preparing, setPreparing] = useState(false);
	const submitting = useNavigation().formAction === action;
	const signOut = useCallback(
		(call?: SignOutCall) => {
			setPreparing(true);
			// A click handler passes its event: only a plain `{ next }` counts.
			const own = typeof call?.next === 'string' ? call.next : next;
			void signOutAfter(before, () =>
				submit(signOutBody(own), {
					method: 'post',
					action,
					encType: 'application/json',
				}),
			).finally(() => setPreparing(false));
		},
		[submit, action, before, next],
	);
	return { signOut, busy: preparing || submitting };
}
