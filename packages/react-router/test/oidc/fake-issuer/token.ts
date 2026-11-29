import type { IssuerCall, Sign, State } from './state';

/** The token endpoint: codes and refresh tokens, rotating when the state says so. */
export const tokenEndpoint = (state: State, sign: Sign) => {
	const spent = new Set<string>();
	return async (call: IssuerCall) => {
		const grant = String(call.body.get('grant_type'));
		state.tokenGrants.push(grant);
		state.tokenCalls.push({
			...call,
			grant,
			auth: call.headers['authorization'] ?? null,
		});
		const refreshing = grant === 'refresh_token';
		const presented = call.body.get('refresh_token');
		if (refreshing && state.refreshFails) {
			return Response.json({ error: 'invalid_grant' }, { status: 400 });
		}
		if (refreshing && state.refuseReusedRefresh && presented) {
			if (spent.has(presented)) {
				return Response.json({ error: 'invalid_grant' }, { status: 400 });
			}
			spent.add(presented);
		}
		state.issued++;
		return Response.json({
			access_token: `access-${state.issued}`,
			token_type: state.tokenType,
			expires_in: state.expiresIn,
			refresh_token:
				refreshing && !state.refreshRotates
					? presented
					: `refresh-${state.issued}`,
			...(!(refreshing && state.refreshOmitsIdToken) && {
				id_token: await sign(),
			}),
		});
	};
};
