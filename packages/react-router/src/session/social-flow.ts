import { safeNext } from './model/safe-next';

/** Marks a flow cookie value that carries the return path: `r1.<base64url path>.<flow>`. */
export const RETURN_MARK = 'r1.';

/** The flow cookie's value: the bare flow token, or the flow token behind its return path when that is not `/`. */
export function packFlow(flow: string, returnTo: string): string {
	if (returnTo === '/') return flow;
	const path = Buffer.from(returnTo, 'utf8').toString('base64url');
	return `${RETURN_MARK}${path}.${flow}`;
}

/** Reads `packFlow` back; a cookie written before the return path existed is the flow token whole. The path is checked again. */
export function unpackFlow(value: string): { flow: string; returnTo: string } {
	if (value.startsWith(RETURN_MARK)) {
		const end = value.indexOf('.', RETURN_MARK.length);
		if (end > RETURN_MARK.length) {
			const path = Buffer.from(
				value.slice(RETURN_MARK.length, end),
				'base64url',
			).toString('utf8');
			return { flow: value.slice(end + 1), returnTo: safeNext(path) };
		}
	}
	return { flow: value, returnTo: '/' };
}
