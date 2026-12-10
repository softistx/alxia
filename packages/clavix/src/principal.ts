import type { StandardSchemaV1 } from '@softistx/alxia';
import type { JwtClaims } from '@softistx/alxia-jwt';

/** Who a verified Clavix access token stands for: what routes behind `bearer()` read as `user`. */
export interface ClavixPrincipal {
	/**
	 * The token's `sub`. With `issuer` it is the `(iss, sub)` key of the
	 * account: what `@softistx/notify` keys subscriptions and notices on, so
	 * an app never derives a key of its own.
	 */
	readonly subject: string;
	/** The tenant of the issuer: the slug of a pattern issuer, or the mapped name of a listed one. */
	readonly tenant: string;
	/** The token's `iss`: the first half of the `(iss, sub)` key, with `subject`. */
	readonly issuer: string;
	/**
	 * Whose token it is: `'machine'` for a `client_credentials` token, whose
	 * `sub` is the client's own id (equal to `client_id`, as Clavix documents
	 * it), `'user'` for a person's.
	 */
	readonly kind: 'user' | 'machine';
	/** The client the token was issued to (`client_id`). */
	readonly clientId: string;
	/** The granted scopes: `scope` split on spaces, `[]` when absent. */
	readonly scopes: readonly string[];
	/** The subject's roles, `[]` when absent. */
	readonly roles: readonly string[];
	/** The verified claims, untouched (`permissions`, `cnf`, …). */
	readonly claims: JwtClaims;
}

const isString = (value: unknown): value is string =>
	typeof value === 'string' && value !== '';

/**
 * The Standard Schema that maps verified claims to a principal. A claim an
 * RFC 9068 token must carry but does not is an issue, so a 401 `claims`.
 */
export function principalSchema(
	tenantOf: (issuer: string) => string | undefined,
): StandardSchemaV1<unknown, ClavixPrincipal> {
	return {
		'~standard': {
			version: 1,
			vendor: '@softistx/alxia-clavix',
			validate(value) {
				const claims = value as JwtClaims;
				const issues: { message: string; path: string[] }[] = [];
				const need = (name: string) =>
					issues.push({ message: `${name} is required`, path: [name] });
				const { iss, sub, client_id: clientId, scope, roles } = claims;
				if (!isString(iss)) need('iss');
				if (!isString(sub)) need('sub');
				if (!isString(clientId)) need('client_id');
				if (scope !== undefined && typeof scope !== 'string') {
					issues.push({ message: 'scope must be a string', path: ['scope'] });
				}
				if (
					roles !== undefined &&
					!(Array.isArray(roles) && roles.every((r) => typeof r === 'string'))
				) {
					issues.push({
						message: 'roles must be an array of strings',
						path: ['roles'],
					});
				}
				const tenant = isString(iss) ? tenantOf(iss) : undefined;
				if (isString(iss) && tenant === undefined) {
					issues.push({ message: 'the issuer has no tenant', path: ['iss'] });
				}
				if (issues.length > 0) return { issues };
				return {
					value: {
						subject: sub as string,
						tenant: tenant as string,
						issuer: iss as string,
						kind: sub === clientId ? 'machine' : 'user',
						clientId: clientId as string,
						scopes:
							typeof scope === 'string' ? scope.split(' ').filter(Boolean) : [],
						roles: roles ?? [],
						claims,
					},
				};
			},
		},
	};
}
