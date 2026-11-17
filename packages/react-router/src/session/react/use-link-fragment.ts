import { useEffect, useRef, useState } from 'react';

export interface LinkFragmentOptions {
	/**
	 * Remove the fragment from the address bar once read
	 * (`history.replaceState`), so a code is not left in the history, a copied
	 * address or a screenshot. Default `false`.
	 */
	readonly drop?: boolean;
}

/**
 * The fragment a mail's link carries (`/invitations/accept#<code>`: a
 * fragment never reaches a server, a log or a `Referer`), decoded and without
 * the `#`. The fragment twin of `useLinkParam`.
 *
 * `undefined` until the page has hydrated and read it (a server render and
 * the first client render agree), then the code, or `null` for a link with
 * none (absent or empty). It is read once and kept for the page's life: with
 * `drop: true` the fragment is removed from the address bar and the value
 * survives it, including React Strict Mode's second effect run, which finds
 * the fragment already gone.
 */
export function useLinkFragment({
	drop = false,
}: LinkFragmentOptions = {}): string | null | undefined {
	const [fragment, setFragment] = useState<string | null | undefined>(
		undefined,
	);
	const read = useRef<string | null | undefined>(undefined);
	useEffect(() => {
		if (read.current === undefined) {
			const raw = window.location.hash.replace(/^#/, '');
			let value: string | null = null;
			if (raw) {
				try {
					value = decodeURIComponent(raw);
				} catch {
					value = raw;
				}
				if (drop) {
					window.history.replaceState(
						window.history.state,
						'',
						window.location.pathname + window.location.search,
					);
				}
			}
			read.current = value;
		}
		setFragment(read.current);
	}, [drop]);
	return fragment;
}
