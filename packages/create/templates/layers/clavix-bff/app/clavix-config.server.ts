import {
  type ClavixRoutes,
  clavixRoutes,
  SessionExpired,
} from "@softistx/alxia-react-router/clavix";
import { accountPictureRelay } from "@softistx/alxia-react-router/media";
import { OidcError } from "@softistx/alxia-react-router/oidc";

type Source = Readonly<Record<string, string | undefined>>;

/** What the app needs besides the `CLAVIX_*` variables `ready()` checks. */
const REQUIRED = ["API_PUBLIC_URL", "APP_ORIGIN", "CLAVIX_SCOPE"] as const;

/**
 * The Clavix routes of this app, read from `env` (`process.env` by default).
 * Nothing is read at import: a spec builds its own with a fake `env` and a
 * fake `fetch`. A missing variable stops here, named, never a default that
 * would sign users in against the wrong address.
 */
export function createClavix(options: {
  /** `Secure` and `__Host-` cookies: `!import.meta.env.DEV`. */
  secure: boolean;
  env?: Source;
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
}): ClavixRoutes {
  const env = options.env ?? process.env;
  const missing = REQUIRED.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}.`);
  }
  return clavixRoutes({
    secure: options.secure,
    api: {
      publicUrl: env.API_PUBLIC_URL as string,
      ...(env.API_URL ? { internalUrl: env.API_URL } : {}),
    },
    appOrigin: env.APP_ORIGIN as string,
    scopes: [env.CLAVIX_SCOPE as string],
    env,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
}

/**
 * A 503 for a call Clavix could not answer (an outage: the session is kept),
 * `undefined` for any other error.
 */
export function outageAnswer(error: unknown): Response | undefined {
  if (!(error instanceof OidcError && error.transient)) return undefined;
  return new Response(null, { status: 503 });
}

/**
 * The loader of `GET /media/accounts/:accountId/picture`: the account's
 * picture, relayed from the API with the signed-in user's DPoP-bound token, so
 * the browser stays on this app's origin.
 */
export function accountPictureLoader(
  clavix: ClavixRoutes,
  env: Source = process.env,
) {
  return accountPictureRelay({
    // The cross-site check compares with the app's own origin, not the
    // request's (behind a proxy the two differ).
    origin: env.APP_ORIGIN,
    upstream: new URL(clavix.apiUrl("/")).origin,
    hasSession: (request) => clavix.hasSession(request),
    signedOut: () => new Response(null, { status: 401 }),
    send: async (upstream, source) => {
      try {
        return await clavix.sendOf(source)(upstream.url, {
          method: upstream.method,
          headers: upstream.headers,
          signal: upstream.signal,
        });
      } catch (error) {
        // An ended session is a 401 for an image, never a redirect to a page.
        if (error instanceof SessionExpired) {
          return new Response(null, { status: 401 });
        }
        const down = outageAnswer(error);
        if (down) return down;
        throw error;
      }
    },
  });
}
