type Source = Readonly<Record<string, string | undefined>>;

const MOCK_ENVIRONMENTS = ["development", "test"];

// A development seam: with AUTH_MOCK=1 the UI signs nobody in at Clavix and
// the API takes the `x-mock-user` header for the account (its own
// AUTH_MOCK=1). It authenticates everyone, so the server refuses to start with
// it unless NODE_ENV is
// development or test (unset included), and the check runs at import.
export function authMockOf(
  source: Source = process.env,
  warn: (message: string) => void = console.warn,
): boolean {
  if (source["AUTH_MOCK"] !== "1") return false;
  if (!MOCK_ENVIRONMENTS.includes(source["NODE_ENV"] ?? "")) {
    throw new Error(
      "AUTH_MOCK=1 authenticates every request: it is a development seam and is refused unless NODE_ENV is development or test.",
    );
  }
  warn(
    "AUTH_MOCK=1: nobody signs in at Clavix and every request is the mock user. Development only.",
  );
  return true;
}

export const authMock = authMockOf();

/** The account the mock signs in, named by AUTH_MOCK_USER (`ada` by default). */
export const MOCK_USER = process.env["AUTH_MOCK_USER"] || "ada";
