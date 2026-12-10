// The worker, built by alxia's Vite plugin after `react-router build` into
// `build/client/service-worker.js`. It precaches the app shell (the entry and
// the root's code and style) and the offline page, caches hashed bundles and
// static files, and never stores a page, a `.data` answer or an API call:
// nothing of the user's reaches a cache.
import { startWorker } from "@softistx/alxia-react-router/pwa/worker";
import { workerContract } from "./pwa";

startWorker({ contract: workerContract });
