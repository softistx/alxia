import { safeNext } from './model/safe-next';
import { isCookieName } from './serialize';
import type { SocialFlowCookie } from './social-types';

/** Marks a flow cookie value that carries the return path: `r1.<base64url path>.<flow>`. */
export const RETURN_MARK = 'r1.';

/** Marks a link flow: `r2.l.<base64url path>.<flow>`. A sign-in flow keeps `r1.` or the bare token, so cookies written before links existed still read as sign-ins. */
export const LINK_MARK = 'r2.l.';

/** Which flow a cookie started. */
export type FlowKind = 'signIn' | 'link';

/** The flow cookie's value: the bare flow token, or the flow token behind its return path when that is not `/`. */
export function packFlow(
	flow: string,
	returnTo: string,
	kind: FlowKind = 'signIn',
): string {
	const path = Buffer.from(returnTo, 'utf8').toString('base64url');
	if (kind === 'link') return `${LINK_MARK}${path}.${flow}`;
	if (returnTo === '/') return flow;
	return `${RETURN_MARK}${path}.${flow}`;
}

/** The path and flow behind a mark, or `null` when the value after it is not `<path>.<flow>`. */
function behind(
	value: string,
	mark: string,
): { flow: string; returnTo: string } | null {
	const end = value.indexOf('.', mark.length);
	if (end <= mark.length) return null;
	const path = Buffer.from(value.slice(mark.length, end), 'base64url').toString(
		'utf8',
	);
	return { flow: value.slice(end + 1), returnTo: safeNext(path) };
}

/** Reads `packFlow` back; a cookie written before the return path or the kind existed is a sign-in whose flow token is the value whole, as is any value whose mark or parts are malformed. The path is checked again. */
export function unpackFlow(value: string): {
	flow: string;
	returnTo: string;
	kind: FlowKind;
} {
	if (value.startsWith(LINK_MARK)) {
		const link = behind(value, LINK_MARK);
		if (link) return { ...link, kind: 'link' };
	} else if (value.startsWith(RETURN_MARK)) {
		const signIn = behind(value, RETURN_MARK);
		if (signIn) return { ...signIn, kind: 'signIn' };
	}
	return { flow: value, returnTo: '/', kind: 'signIn' };
}

/** The flow cookie's checked name (prefixed when secure), lifetime and flag. */
export function flowCookieOf(flowCookie: SocialFlowCookie): {
	readonly name: string;
	readonly seconds: number;
	readonly secure: boolean;
} {
	const { secure, seconds = 600 } = flowCookie;
	const baseName = flowCookie.name ?? 'social_flow';
	if (!isCookieName(baseName) || /^__(?:Host|Secure)-/.test(baseName)) {
		throw new TypeError(
			`socialRoutes(): flowCookie.name ${JSON.stringify(baseName)} must be an RFC 6265 cookie name with no __Secure- or __Host- prefix (the package adds __Secure- when secure is true).`,
		);
	}
	if (!Number.isFinite(seconds) || seconds <= 0) {
		throw new TypeError(
			`socialRoutes(): flowCookie.seconds must be a finite number above 0; got ${seconds}.`,
		);
	}
	return { name: `${secure ? '__Secure-' : ''}${baseName}`, seconds, secure };
}
