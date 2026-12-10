import type { Config } from "@react-router/dev/config";

export default {
  ssr: true,
  // The route manifest ships with the first page: the worker precaches the
  // built files, and a lazy manifest would fetch it from the network offline.
  routeDiscovery: { mode: "initial" },
} satisfies Config;
