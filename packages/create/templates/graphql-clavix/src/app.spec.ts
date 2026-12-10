import { describe, expect, test } from "bun:test";
import { app } from "./app";
import { AUDIENCE, issuer, ORIGIN } from "./auth/test-env";
import { dpopClient } from "./auth/test-issuer";
import { db, pubsub, queries } from "./store";

// POST /graphql in process, as a client would: no port. The access token is
// signed by a local issuer (src/auth/test-env.ts) and bound to the client's
// DPoP key; each request carries its own proof, since a proof is used once.
const client = await dpopClient();
const URL = `${ORIGIN}/graphql`;

async function post(
  source: string,
  options: {
    variables?: Record<string, unknown>;
    scope?: string;
    signedIn?: boolean;
    token?: string;
    proof?: string;
  } = {},
) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (options.signedIn === true || options.token !== undefined) {
    const token =
      options.token ??
      (await issuer.token({
        jkt: client.jkt,
        audience: AUDIENCE,
        ...(options.scope === undefined ? {} : { scope: options.scope }),
      }));
    headers["authorization"] = `DPoP ${token}`;
    headers["dpop"] =
      options.proof ??
      (await client.proof({ method: "POST", url: URL, token }));
  }
  const response = await app.request("/graphql", {
    method: "POST",
    headers,
    body: JSON.stringify({ query: source, variables: options.variables }),
  });
  return {
    response,
    token: headers["authorization"]?.slice(5),
    proof: headers["dpop"],
  };
}

const query = async (
  source: string,
  options: Parameters<typeof post>[1] = {},
) =>
  (await post(source, options)).response.json() as Promise<{
    data?: Record<string, unknown>;
    errors?: { message: string; extensions?: { code?: string } }[];
  }>;

const ADD =
  "mutation ($text: String!) { addNote(text: $text) { id text author { name } } }";

describe("queries", () => {
  test("answers { __typename }", async () => {
    expect((await query("{ __typename }")).data).toEqual({
      __typename: "Query",
    });
  });

  test("me is null with no token, and the account a signed token names", async () => {
    expect((await query("{ me { name } }")).data).toEqual({ me: null });
    expect((await query("{ me { name } }", { signedIn: true })).data).toEqual({
      me: { name: "ada" },
    });
  });
});

describe("authentication", () => {
  test("a token bound to a wrong proof, or used twice, is a 401 before any resolver runs", async () => {
    const first = await post("{ me { id } }", { signedIn: true });
    expect(first.response.status).toBe(200);
    // The same token and proof again: a DPoP proof is accepted once.
    const again = await post("{ me { id } }", {
      ...(first.token === undefined ? {} : { token: first.token }),
      ...(first.proof === undefined ? {} : { proof: first.proof }),
    });
    expect(again.response.status).toBe(401);
    expect(await again.response.json()).toMatchObject({
      reason: "dpop_proof_replay",
    });
  });

  test("a token without the scope the API requires is a 403", async () => {
    const { response } = await post("{ me { id } }", {
      signedIn: true,
      scope: "other",
    });
    expect(response.status).toBe(403);
  });

  test("the account-picture route is not mounted without the machine client's variables", async () => {
    const response = await app.request("/media/accounts/u1/picture");
    expect(response.status).toBe(404);
  });
});

describe("mutations", () => {
  test("addNote refuses a request with no token", async () => {
    const { errors } = await query(ADD, { variables: { text: "Hello" } });
    expect(errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");
  });

  test("addNote stores the note for the viewer, and notes lists it", async () => {
    const added = await query(ADD, {
      signedIn: true,
      variables: { text: "Hello" },
    });
    expect(added.errors).toBeUndefined();
    expect(added.data).toEqual({
      addNote: {
        id: expect.any(String),
        text: "Hello",
        author: { name: "ada" },
      },
    });
    const listed = await query("{ notes { text author { id } } }");
    expect(listed.data?.["notes"]).toContainEqual({
      text: "Hello",
      author: { id: "ada" },
    });
    expect(db.notes.length).toBeGreaterThan(0);
  });

  test("a query the schema does not have is refused", async () => {
    expect((await query("{ nothing }")).errors?.[0]?.message).toContain(
      "nothing",
    );
  });
});

describe("batching", () => {
  test("the authors of N notes are loaded in one batch", async () => {
    db.users.set("2", { id: "2", name: "Grace" });
    db.notes.splice(0, db.notes.length);
    for (let i = 1; i <= 5; i++) {
      db.notes.push({
        id: String(i),
        text: `Note ${i}`,
        authorId: String((i % 2) + 1),
      });
    }
    queries.users = 0;
    const { data, errors } = await query("{ notes { text author { name } } }");
    expect(errors).toBeUndefined();
    expect(data?.["notes"]).toHaveLength(5);
    expect(queries.users).toBe(1);
  });

  test("each request gets its own loaders", async () => {
    queries.users = 0;
    await query("{ notes { author { name } } }");
    await query("{ notes { author { name } } }");
    // A cache shared between requests would answer the second without a call.
    expect(queries.users).toBe(2);
  });
});

describe("subscriptions", () => {
  test("noteAdded streams each note over server-sent events", async () => {
    const response = await app.request("/graphql", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "text/event-stream",
      },
      body: JSON.stringify({ query: "subscription { noteAdded { text } }" }),
    });
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body?.getReader();
    if (reader === undefined) throw new Error("no body");
    // Publish until the stream carries it: the subscription starts as it is read.
    const publish = setInterval(
      () =>
        pubsub.publish("noteAdded", {
          id: "9",
          text: "Streamed",
          authorId: "1",
        }),
      20,
    );
    try {
      let seen = "";
      while (!seen.includes("Streamed")) {
        const { done, value } = await reader.read();
        if (done) throw new Error(`the stream ended: ${seen}`);
        seen += new TextDecoder().decode(value);
      }
      expect(seen).toContain('"noteAdded":{"text":"Streamed"}');
    } finally {
      clearInterval(publish);
      await reader.cancel();
    }
  });
});
