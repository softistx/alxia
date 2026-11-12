/** A React Router `data(body, { status })` value, as a route throws it. */
export type DataRefusal = {
	type: 'DataWithResponseInit';
	data: unknown;
	init: { status: number };
};

/** What `isRouteRefusal` narrows to: a thrown `data()` with a status, or a thrown `Response`. */
export type RouteRefusal = DataRefusal | Response;

/**
 * Whether a caught value is a route refusal: a React Router `data(body, {
 * status })` value (what `oauthConsent`'s action throws) or a thrown
 * `Response`. Read its status with `routeRefusalStatus`. A plain `Error`, a
 * non-object, or a `data()` with no status is not one.
 */
export function isRouteRefusal(value: unknown): value is RouteRefusal {
	if (value instanceof Response) return true;
	if (typeof value !== 'object' || value === null) return false;
	const v = value as { type?: unknown; init?: { status?: unknown } | null };
	return (
		v.type === 'DataWithResponseInit' && typeof v.init?.status === 'number'
	);
}

/** The status of a route refusal, or `undefined` for any other value. */
export function routeRefusalStatus(value: unknown): number | undefined {
	if (!isRouteRefusal(value)) return undefined;
	return value instanceof Response ? value.status : value.init.status;
}
