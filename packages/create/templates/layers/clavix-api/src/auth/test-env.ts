import { startIssuer } from "./test-issuer";

// Imported first by every spec that loads ./clavix: that module reads the
// CLAVIX_* variables once, when it is first imported, so they are set here, to
// a local issuer, before it is. One issuer serves every spec file of the run.
export const AUDIENCE = "https://api.example.com";
export const ORIGIN = "https://api.example.com";
export const SCOPE = "notes";
export const issuer = await startIssuer();

Bun.env["CLAVIX_ISSUER"] = issuer.issuer;
Bun.env["CLAVIX_AUDIENCE"] = AUDIENCE;
Bun.env["CLAVIX_API_ORIGIN"] = ORIGIN;
Bun.env["CLAVIX_SCOPE"] = SCOPE;
// Specs run on the process's memory store, whatever a developer's .env says.
delete Bun.env["REDIS_URL"];
// A spec that needs the picture route injects its own machine client.
delete Bun.env["CLAVIX_MACHINE_CLIENT_ID"];
delete Bun.env["CLAVIX_MACHINE_SECRET_FILE"];
