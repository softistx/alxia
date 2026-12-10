import { createServer } from "@softistx/alxia-react-router";
import { pageHeaders, secureHeaders } from "@softistx/alxia-secure-headers";

const production = process.env["NODE_ENV"] === "production";

// A Content-Security-Policy with a nonce per request, no 'unsafe-inline'
// script: `pageHeaders` writes it for the pages, `secureHeaders` the
// other headers for the client's files (a script file needs no policy).
export default createServer({
  beforeAll: (app) =>
    app.use(
      secureHeaders({
        contentSecurityPolicy: false,
        strictTransportSecurity: production
          ? "max-age=31536000; includeSubDomains"
          : false,
      }),
    ),
  configure: (app) => app.use(pageHeaders({ https: production })),
});
