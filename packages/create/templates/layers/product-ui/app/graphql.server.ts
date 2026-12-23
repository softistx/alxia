import type { TypedDocumentNode } from "@graphql-typed-document-node/core";
import { SessionExpired } from "@softistx/alxia-react-router/clavix";
import { print } from "graphql";
import { authMock, MOCK_USER } from "./auth-mock.server";
import { clavix } from "./clavix.server";
import { outageAnswer } from "./clavix-config.server";

type Send = (url: string, init?: RequestInit) => Promise<Response>;

/** The API refused an operation: its first error's message, and every code. */
export class GraphQLRefused extends Error {
  constructor(
    message: string,
    readonly codes: readonly string[],
  ) {
    super(message);
    this.name = "GraphQLRefused";
  }
}

// With AUTH_MOCK=1 the API reads the account from `x-mock-user`; otherwise the
// call is the user's own, sent with the DPoP-bound token Clavix gave the
// session (`sendOf` refreshes it, signs each call, and throws SessionExpired
// when the session ended).
function sendOf(request: Request): Send {
  if (!authMock) return clavix.sendOf(request);
  return (url, init) => {
    const headers = new Headers(init?.headers);
    headers.set("x-mock-user", MOCK_USER);
    return fetch(url, { ...init, headers });
  };
}

/**
 * Runs one operation against the API as the request's user. Call it in a
 * loader or an action; an ended session is answered here (a redirect to
 * sign-in), a Clavix outage is a 503, and the API's refusals throw
 * `GraphQLRefused`.
 */
export async function execute<Data, Variables extends Record<string, unknown>>(
  request: Request,
  document: TypedDocumentNode<Data, Variables>,
  ...[variables]: Variables extends Record<string, never> ? [] : [Variables]
): Promise<Data> {
  try {
    const url = authMock
      ? `${process.env["API_URL"] ?? process.env["API_PUBLIC_URL"]}/graphql`
      : clavix.apiUrl();
    const response = await sendOf(request)(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: print(document), variables }),
    });
    const body = (await response.json()) as {
      data?: Data;
      errors?: { message: string; extensions?: { code?: string } }[];
    };
    if (body.errors?.length || !body.data) {
      const errors = body.errors ?? [];
      throw new GraphQLRefused(
        errors[0]?.message ?? `The API answered ${response.status}.`,
        errors.flatMap((error) => error.extensions?.code ?? []),
      );
    }
    return body.data;
  } catch (error) {
    if (error instanceof SessionExpired) throw error.answer;
    throw outageAnswer(error) ?? error;
  }
}
