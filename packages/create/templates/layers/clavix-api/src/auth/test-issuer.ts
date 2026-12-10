import {
  calculateJwkThumbprint,
  exportJWK,
  generateKeyPair,
  type JWK,
  SignJWT,
} from "jose";

// What the specs of an API that verifies Clavix tokens share: an issuer
// served on a local port (its discovery document and its JWKS), access tokens
// signed with jose, and the DPoP proofs of a client. Nothing leaves the
// machine, and no Clavix tenant is needed.

const KID = "spec-key";

// The issuer's signing key, and the server that publishes its public half.
export async function startIssuer() {
  const { publicKey, privateKey } = await generateKeyPair("ES256");
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: KID, alg: "ES256" };
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch(request) {
      const url = new URL(request.url);
      const base = `${url.origin}/acme`;
      if (url.pathname === "/acme/.well-known/openid-configuration") {
        return Response.json({ issuer: base, jwks_uri: `${base}/jwks.json` });
      }
      if (url.pathname === "/acme/jwks.json") {
        return Response.json({ keys: [jwk] });
      }
      return new Response("no", { status: 404 });
    },
  });
  const issuer = `http://127.0.0.1:${server.port}/acme`;
  return {
    issuer,
    stop: () => server.stop(true),
    // An access token the issuer signed, bound to `jkt` (the client's key).
    async token(options: {
      jkt: string;
      audience: string;
      scope?: string;
      subject?: string;
    }) {
      return new SignJWT({
        scope: options.scope ?? "notes",
        client_id: "web",
        cnf: { jkt: options.jkt },
      })
        .setProtectedHeader({ alg: "ES256", kid: KID, typ: "at+jwt" })
        .setIssuer(issuer)
        .setAudience(options.audience)
        .setSubject(options.subject ?? "ada")
        .setJti(crypto.randomUUID())
        .setIssuedAt()
        .setExpirationTime("10m")
        .sign(privateKey);
    },
  };
}

// A client's DPoP key and the proofs it signs for one request (RFC 9449).
export async function dpopClient() {
  const { publicKey, privateKey } = await generateKeyPair("ES256");
  const jwk = await exportJWK(publicKey);
  return {
    jkt: await calculateJwkThumbprint(jwk),
    async proof(options: { method: string; url: string; token: string }) {
      const ath = Buffer.from(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(options.token),
        ),
      ).toString("base64url");
      return new SignJWT({ htm: options.method, htu: options.url, ath })
        .setProtectedHeader({ alg: "ES256", typ: "dpop+jwt", jwk })
        .setJti(crypto.randomUUID())
        .setIssuedAt()
        .sign(privateKey);
    },
  };
}
