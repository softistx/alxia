import { exportJWK, generateKeyPair, SignJWT } from "jose";

// What the specs of this app share: a fake Clavix and a fake API answered in
// process, as the `fetch` the routes are given. Nothing leaves the machine.

export const ISSUER = "https://id.test";
export const APP = "https://app.test";
export const API = "https://api.test";

export const ENV = {
  APP_ORIGIN: APP,
  API_PUBLIC_URL: API,
  CLAVIX_SCOPE: "notes",
  CLAVIX_ISSUER: ISSUER,
  CLAVIX_CLIENT_ID: "app",
  CLAVIX_CLIENT_SECRET: "s3cret",
  CLAVIX_SESSION_SECRET: "x".repeat(40),
};

const { privateKey, publicKey } = await generateKeyPair("RS256");
const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };

export function fakeIssuer() {
  /** The pushed authorization requests the issuer accepted. */
  const pushed: URLSearchParams[] = [];
  /** The API's calls: URL and `Authorization` scheme. */
  const apiCalls: { url: string; authorization: string | null }[] = [];
  let nonce = "";

  const fetcher = async (
    input: string,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(input);
    if (url.origin === API) {
      apiCalls.push({
        url: input,
        authorization: new Headers(init?.headers).get("authorization"),
      });
      return new Response("png", {
        headers: { "content-type": "image/png" },
      });
    }
    switch (url.pathname) {
      case "/.well-known/openid-configuration":
        return Response.json({
          issuer: ISSUER,
          authorization_endpoint: `${ISSUER}/authorize`,
          token_endpoint: `${ISSUER}/token`,
          jwks_uri: `${ISSUER}/jwks`,
          end_session_endpoint: `${ISSUER}/logout`,
          pushed_authorization_request_endpoint: `${ISSUER}/par`,
          require_pushed_authorization_requests: true,
          dpop_signing_alg_values_supported: ["ES256"],
        });
      case "/jwks":
        return Response.json({ keys: [jwk] });
      case "/par": {
        const body = new URLSearchParams(String(init?.body));
        pushed.push(body);
        nonce = body.get("nonce") ?? "";
        return Response.json(
          { request_uri: "urn:par:abc", expires_in: 60 },
          { status: 201 },
        );
      }
      case "/token": {
        const now = Math.floor(Date.now() / 1000);
        const idToken = await new SignJWT({
          iss: ISSUER,
          aud: "app",
          sub: "user-1",
          name: "Ada",
          iat: now,
          exp: now + 3600,
          nonce,
        })
          .setProtectedHeader({ alg: "RS256", kid: "k1" })
          .sign(privateKey);
        return Response.json({
          access_token: "access-1",
          token_type: "DPoP",
          expires_in: 300,
          refresh_token: "refresh-1",
          id_token: idToken,
        });
      }
      default:
        return new Response("not found", { status: 404 });
    }
  };
  return { fetcher, pushed, apiCalls };
}

/** The `Set-Cookie` lines a browser keeps, as a `Cookie` header. */
export const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .filter((line) => !/Max-Age=0/.test(line))
    .map((line) => line.split(";")[0])
    .join("; ");
