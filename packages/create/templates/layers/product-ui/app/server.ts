import { createServer } from "@softistx/alxia-react-router";
import {
  MANIFEST_HEADERS,
  MANIFEST_PATH,
  SERVICE_WORKER_URL,
} from "@softistx/alxia-react-router/pwa";
import { noCache } from "@softistx/alxia-react-router/pwa/server";
import { secureHeaders } from "@softistx/alxia-secure-headers";
import { pageHeadersOf } from "./csp.server";
import { feedbackWarning, feedbackWidget } from "./feedback.server";
import { manifestResponse } from "./manifest.server";

const production = process.env["NODE_ENV"] === "production";

const warning = feedbackWarning();
if (warning) console.warn(warning);

// A Content-Security-Policy with a nonce per request, no 'unsafe-inline'
// script: `pageHeaders` writes it for the pages (the feedback widget's origin
// joins script-src and connect-src only when the widget is on),
// `secureHeaders` the other headers for the client's files (a script file
// needs no policy).
export default createServer({
  beforeAll: (app) =>
    app
      // The worker is always revalidated: a stale worker would pin old files.
      .use(SERVICE_WORKER_URL, noCache)
      .use(
        secureHeaders({
          contentSecurityPolicy: false,
          strictTransportSecurity: production
            ? "max-age=31536000; includeSubDomains"
            : false,
        }),
      ),
  configure: (app) =>
    app
      .get(MANIFEST_PATH, async ({ request, reply }) =>
        reply(200, await manifestResponse(request).text(), {
          headers: MANIFEST_HEADERS,
        }),
      )
      .use(
        pageHeadersOf(
          production,
          feedbackWidget,
          process.env["CLAVIX_ISSUER"] || null,
        ),
      ),
});
