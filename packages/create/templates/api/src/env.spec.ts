import { expect, test } from "bun:test";

// src/env.ts checks Bun.env once, when it is first imported: a spec gives it
// a fresh copy (a query string makes a new module, so the import names its
// extension) under the value it tests.
const key = "TRUSTED_PROXIES";
const load = async (trustedProxies: string) => {
  const before = Bun.env[key];
  Bun.env[key] = trustedProxies;
  try {
    return await import(
      `./env.ts?trusted=${encodeURIComponent(trustedProxies)}`
    );
  } finally {
    if (before === undefined) delete Bun.env[key];
    else Bun.env[key] = before;
  }
};

test("a malformed TRUSTED_PROXIES stops the app, naming the variable", async () => {
  await expect(load("10.0.0.0/8, not-a-range")).rejects.toThrow(
    'TRUSTED_PROXIES: parseTrustedProxies: "not-a-range" is not an IP address, a CIDR range or the keyword cloudflare',
  );
});

test("comma-separated ranges are trimmed, and an empty list declares no proxy", async () => {
  const { env } = await load("10.0.0.0/8, 172.16.0.0/12");
  expect(env.TRUSTED_PROXIES).toEqual(["10.0.0.0/8", "172.16.0.0/12"]);
  expect((await load("")).env.TRUSTED_PROXIES).toBeUndefined();
});

test("the keyword cloudflare expands to Cloudflare's ranges, beside other entries", async () => {
  const { cloudflareRanges } = await import("@softistx/alxia");
  const { env } = await load("cloudflare, 172.16.0.0/12");
  expect(env.TRUSTED_PROXIES).toEqual([...cloudflareRanges, "172.16.0.0/12"]);
});

test("the keyword is case-insensitive, and an empty entry stops the app", async () => {
  const { cloudflareRanges } = await import("@softistx/alxia");
  expect((await load("Cloudflare")).env.TRUSTED_PROXIES).toEqual([
    ...cloudflareRanges,
  ]);
  await expect(load("10.0.0.0/8,,172.16.0.0/12")).rejects.toThrow(
    "TRUSTED_PROXIES: parseTrustedProxies: entry 2 is empty",
  );
  await expect(load("0.0.0.0/0")).rejects.toThrow("would trust every address");
});
