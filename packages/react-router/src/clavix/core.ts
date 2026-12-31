import {
	type OidcCallbackOptions,
	type OidcClient,
	type OidcSignInOptions,
	oidcClient,
} from '../oidc';
import { hasCookie, serializeCookie } from '../session/serialize';
import { checkApiUrls, rewritingFetch, type Send } from './api-url';
import { type ClavixSettings, readSettings, withDefaults } from './env';
import type { ClavixRoutesOptions } from './types';

interface Built {
	readonly client: OidcClient;
	readonly settings: ClavixSettings;
}

/** The relying party of {@link clavixRoutes}, built on first use, and what every part shares. */
export function clavixCore(options: ClavixRoutesOptions) {
	const urls = checkApiUrls(options.api);
	const graphqlPath = options.api.graphqlPath ?? '/graphql';
	const paths = {
		start: options.paths?.start ?? '/auth/clavix',
		callback: options.paths?.callback ?? '/auth/clavix/callback',
		signIn: options.paths?.signIn ?? '/sign-in',
	};
	const origin = () =>
		typeof options.appOrigin === 'function'
			? options.appOrigin()
			: options.appOrigin;
	const transport: Send = (input, init) =>
		(options.fetch ?? fetch)(input, init);
	const log = options.log ?? console;

	const build = async (): Promise<Built> => {
		const settings = await readSettings({
			env: withDefaults(options.env ?? process.env, {
				appOrigin: origin(),
				callbackPath: paths.callback,
				signInPath: paths.signIn,
			}),
			readFile: options.readFile,
			statFile: options.statFile,
		});
		const resource = settings.audience ?? `${urls.publicBase}${graphqlPath}`;
		const client = oidcClient({
			...settings,
			secure: options.secure,
			scopes: ['profile', 'email', ...(options.scopes ?? []), 'offline_access'],
			// The access token is for the API, whose public GraphQL URL is the resource (RFC 8707).
			tokenParams: { resource },
			authorizationParams: { resource },
			par: 'always',
			dpop: {},
			revokeOnLogout: true,
			refreshFlightMs: options.refreshFlightMs,
			issuerTimeoutMs: options.issuerTimeoutMs,
			fetch: rewritingFetch(transport, urls.publicBase, urls.internalBase),
			signInPath: paths.signIn,
			sessionLimit: options.sessionLimit,
			onRevokeError:
				options.onRevokeError ??
				((error) => {
					// A flood past the limit must not fill the warnings.
					if (error.code === 'rate-limited') {
						log.info?.(`clavix: revocation skipped (${error.code})`);
					} else log.warn(`clavix: revocation failed (${error.code})`);
				}),
		});
		return { client, settings };
	};
	let built: Promise<Built> | undefined;
	/** Reads the environment once; a failure is not cached, so a fixed environment is read again. */
	const core = (): Promise<Built> => {
		built ??= build().catch((error) => {
			built = undefined;
			throw error;
		});
		return built;
	};
	const oidc = async () => (await core()).client;
	const secure = options.secure;

	return {
		urls,
		graphqlPath,
		paths,
		origin,
		log,
		secure,
		stepUp: options.stepUp,
		signInLimit: options.signInLimit,
		core,
		oidc,
		/** The `Set-Cookie` that ends the sealed token cookie. */
		async clearCookie() {
			return serializeCookie((await oidc()).names.session, '', {
				maxAge: 0,
				secure,
			});
		},
		async hasSession(request: Request) {
			return hasCookie(request, (await oidc()).names.session);
		},
		/** The cookie sign-out sets, since the end-session redirect cannot carry a query. */
		async signedOutName() {
			const { settings } = await core();
			return `${secure ? '__Host-' : ''}${settings.name}_signed_out`;
		},
		/** The routes' view of the relying party: each call builds it first. */
		lazy: {
			callback: async (
				request: Request,
				callbackOptions?: OidcCallbackOptions,
			) => (await oidc()).callback(request, callbackOptions),
			logout: async (request: Request) => (await oidc()).logout(request),
			signIn: async (request: Request, signInOptions?: OidcSignInOptions) =>
				(await oidc()).signIn(request, signInOptions),
		},
	};
}

export type ClavixCore = ReturnType<typeof clavixCore>;
