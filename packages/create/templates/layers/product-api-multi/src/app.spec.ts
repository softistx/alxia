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
    /** The account the token names (`ada` by default). */
    subject?: string;
    signedIn?: boolean;
    stream?: boolean;
    token?: string;
    proof?: string;
  } = {},
) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(options.stream ? { accept: "text/event-stream" } : {}),
  };
  if (options.signedIn === true || options.token !== undefined) {
    const token =
      options.token ??
      (await issuer.token({
        jkt: client.jkt,
        audience: AUDIENCE,
        ...(options.subject === undefined ? {} : { subject: options.subject }),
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

const CREATE =
  "mutation ($name: String!) { createOrganisation(name: $name) { id name role } }";
const ADD =
  "mutation ($organisationId: ID!, $text: String!) { addNote(organisationId: $organisationId, text: $text) { id text organisationId author { name } } }";
const NOTES =
  "query ($organisationId: ID!) { notes(organisationId: $organisationId) { id text } }";
const NOTE =
  "query ($organisationId: ID!, $id: ID!) { note(organisationId: $organisationId, id: $id) { id text } }";
const UPDATE =
  "mutation ($organisationId: ID!, $id: ID!, $text: String!) { updateNote(organisationId: $organisationId, id: $id, text: $text) { id text } }";

/** A field of a result's data, which the test expects to be there. */
function field<T>(
  result: { data?: Record<string, unknown> | null },
  name: string,
): T {
  const value = result.data?.[name];
  if (value === undefined || value === null) throw new Error(`no ${name}`);
  return value as T;
}

const as = (subject: string) => ({ signedIn: true, subject });
const code = (result: { errors?: { extensions?: { code?: string } }[] }) =>
  result.errors?.[0]?.extensions?.code;

/** Two accounts, each the owner of an organisation holding one note. */
async function twoOrganisations() {
  const tag = crypto.randomUUID().slice(0, 8);
  const ada = `ada-${tag}`;
  const bob = `bob-${tag}`;
  const make = async (who: string) => {
    const created = await query(CREATE, {
      ...as(who),
      variables: { name: `${who} Inc` },
    });
    const organisation = field<{ id: string }>(
      created,
      "createOrganisation",
    ).id;
    const added = await query(ADD, {
      ...as(who),
      variables: { organisationId: organisation, text: `${who}'s note` },
    });
    const note = field<{ id: string }>(added, "addNote").id;
    return { who, organisation, note };
  };
  return { a: await make(ada), b: await make(bob) };
}

describe("organisations", () => {
  test("creating one needs a token, and makes the viewer its owner", async () => {
    const refused = await query(CREATE, { variables: { name: "Acme" } });
    expect(code(refused)).toBe("UNAUTHENTICATED");
    const created = await query(CREATE, {
      ...as("founder"),
      variables: { name: "  Acme  " },
    });
    expect(created.data?.["createOrganisation"]).toMatchObject({
      name: "Acme",
      role: "owner",
    });
  });

  test("a name of 0 or over 80 characters is refused", async () => {
    for (const name of ["   ", "x".repeat(81)]) {
      const refused = await query(CREATE, {
        ...as("founder"),
        variables: { name },
      });
      expect(code(refused)).toBe("BAD_USER_INPUT");
    }
  });

  test("organisations lists the viewer's own, and only theirs", async () => {
    const { a, b } = await twoOrganisations();
    const listed = async (who: string) =>
      field<{ id: string }[]>(
        await query("{ organisations { id } }", as(who)),
        "organisations",
      ).map((o) => o.id);
    expect(await listed(a.who)).toEqual([a.organisation]);
    expect(await listed(b.who)).toEqual([b.organisation]);
    expect(code(await query("{ organisations { id } }"))).toBe(
      "UNAUTHENTICATED",
    );
  });
});

describe("tenant isolation", () => {
  test("a member reads and writes their own organisation's notes", async () => {
    const { a } = await twoOrganisations();
    const added = await query(ADD, {
      ...as(a.who),
      variables: { organisationId: a.organisation, text: "Second" },
    });
    expect(added.errors).toBeUndefined();
    expect(added.data?.["addNote"]).toMatchObject({
      text: "Second",
      organisationId: a.organisation,
      author: { name: a.who },
    });
    const listed = await query(NOTES, {
      ...as(a.who),
      variables: { organisationId: a.organisation },
    });
    expect(listed.data?.["notes"]).toHaveLength(2);
  });

  test("notes, note and addNote refuse a viewer who is not a member, by organisation id", async () => {
    const { a, b } = await twoOrganisations();
    const before = db.notes.length;
    const asA = as(a.who);
    const variables = { organisationId: b.organisation };
    const read = await query(NOTES, { ...asA, variables });
    const byId = await query(NOTE, {
      ...asA,
      variables: { ...variables, id: b.note },
    });
    const write = await query(ADD, {
      ...asA,
      variables: { ...variables, text: "Intruder" },
    });
    const edit = await query(UPDATE, {
      ...asA,
      variables: { ...variables, id: b.note, text: "Intruder" },
    });
    for (const refused of [read, byId, write, edit]) {
      expect(code(refused)).toBe("ORGANISATION_NOT_FOUND");
      // Nullable fields come back null: nothing of the other organisation.
      expect(JSON.stringify(refused.data ?? {})).not.toContain(b.who);
    }
    expect(db.notes.length).toBe(before);
    expect(db.notes.find((n) => n.id === b.note)?.text).toBe(`${b.who}'s note`);
  });

  test("an organisation that does not exist is refused the same way, so none can be probed", async () => {
    const { a } = await twoOrganisations();
    const missing = await query(NOTES, {
      ...as(a.who),
      variables: { organisationId: crypto.randomUUID() },
    });
    expect(code(missing)).toBe("ORGANISATION_NOT_FOUND");
    expect(missing.errors?.[0]?.message).toBe("No such organisation");
  });

  test("another organisation's note id is not found through one's own organisation", async () => {
    const { a, b } = await twoOrganisations();
    const variables = { organisationId: a.organisation, id: b.note };
    const read = await query(NOTE, { ...as(a.who), variables });
    expect(read.data?.["note"]).toBeNull();
    const edit = await query(UPDATE, {
      ...as(a.who),
      variables: { ...variables, text: "Hijacked" },
    });
    expect(code(edit)).toBe("NOTE_NOT_FOUND");
    expect(db.notes.find((n) => n.id === b.note)?.text).toBe(`${b.who}'s note`);
  });

  test("every tenant operation refuses a request with no token", async () => {
    const { a } = await twoOrganisations();
    const variables = { organisationId: a.organisation, id: a.note, text: "x" };
    for (const source of [NOTES, NOTE, ADD, UPDATE]) {
      expect(code(await query(source, { variables }))).toBe("UNAUTHENTICATED");
    }
  });

  test("a member may update a note of their own organisation", async () => {
    const { a } = await twoOrganisations();
    const edit = await query(UPDATE, {
      ...as(a.who),
      variables: { organisationId: a.organisation, id: a.note, text: "Edited" },
    });
    expect(edit.data?.["updateNote"]).toEqual({ id: a.note, text: "Edited" });
  });
});

describe("queries", () => {
  test("a query the schema does not have is refused", async () => {
    expect((await query("{ nothing }")).errors?.[0]?.message).toContain(
      "nothing",
    );
  });
});

describe("batching", () => {
  test("the authors of N notes are loaded in one batch", async () => {
    const { a } = await twoOrganisations();
    db.users.set("2", { id: "2", name: "Grace" });
    for (let i = 0; i < 4; i++) {
      db.notes.push({
        id: `batch-${i}`,
        organisationId: a.organisation,
        text: `Note ${i}`,
        authorId: i % 2 === 0 ? "2" : a.who,
      });
    }
    queries.users = 0;
    const { data, errors } = await query(
      "query ($id: ID!) { notes(organisationId: $id) { text author { name } } }",
      { ...as(a.who), variables: { id: a.organisation } },
    );
    expect(errors).toBeUndefined();
    expect(data?.["notes"]).toHaveLength(5);
    expect(queries.users).toBe(1);
  });
});

describe("subscriptions", () => {
  const SUBSCRIBE =
    "subscription ($id: ID!) { noteAdded(organisationId: $id) { text } }";

  test("noteAdded streams the notes of the member's organisation only", async () => {
    const { a, b } = await twoOrganisations();
    const { response } = await post(SUBSCRIBE, {
      ...as(a.who),
      stream: true,
      variables: { id: a.organisation },
    });
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body?.getReader();
    if (reader === undefined) throw new Error("no body");
    const note = (organisationId: string, text: string) => ({
      id: "9",
      organisationId,
      text,
      authorId: "1",
    });
    // Publish until the stream carries it: the subscription starts as it is read.
    const publish = setInterval(() => {
      void pubsub.publish("noteAdded", note(b.organisation, "Elsewhere"));
      void pubsub.publish("noteAdded", note(a.organisation, "Streamed"));
    }, 20);
    try {
      let seen = "";
      while (!seen.includes("Streamed")) {
        const { done, value } = await reader.read();
        if (done) throw new Error(`the stream ended: ${seen}`);
        seen += new TextDecoder().decode(value);
      }
      expect(seen).toContain('"noteAdded":{"text":"Streamed"}');
      expect(seen).not.toContain("Elsewhere");
    } finally {
      clearInterval(publish);
      await reader.cancel();
    }
  });

  test("a viewer removed from the organisation stops receiving its notes", async () => {
    const { a } = await twoOrganisations();
    const { response } = await post(SUBSCRIBE, {
      ...as(a.who),
      stream: true,
      variables: { id: a.organisation },
    });
    const reader = response.body?.getReader();
    if (reader === undefined) throw new Error("no body");
    const note = (text: string) => ({
      id: "9",
      organisationId: a.organisation,
      text,
      authorId: "1",
    });
    const publish = setInterval(() => {
      void pubsub.publish(
        "noteAdded",
        note(
          db.memberships.get(a.organisation)?.has(a.who) ? "Before" : "After",
        ),
      );
    }, 20);
    try {
      let seen = "";
      while (!seen.includes("Before")) {
        const { done, value } = await reader.read();
        if (done) throw new Error(`the stream ended early: ${seen}`);
        seen += new TextDecoder().decode(value);
      }
      db.memberships.get(a.organisation)?.delete(a.who);
      // Events keep coming; the stream must end without carrying one.
      let after = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        after += new TextDecoder().decode(value);
      }
      expect(after).not.toContain("After");
    } finally {
      clearInterval(publish);
      await reader.cancel().catch(() => {});
    }
  });

  test("a viewer who is not a member gets a refusal, not a stream of the other organisation", async () => {
    const { a, b } = await twoOrganisations();
    const { response } = await post(SUBSCRIBE, {
      ...as(a.who),
      stream: true,
      variables: { id: b.organisation },
    });
    const reader = response.body?.getReader();
    if (reader === undefined) throw new Error("no body");
    const publish = setInterval(
      () =>
        pubsub.publish("noteAdded", {
          id: "9",
          organisationId: b.organisation,
          text: "Secret",
          authorId: "1",
        }),
      20,
    );
    try {
      let seen = "";
      while (!seen.includes("ORGANISATION_NOT_FOUND")) {
        const { done, value } = await reader.read();
        if (done) break;
        seen += new TextDecoder().decode(value);
      }
      expect(seen).toContain("ORGANISATION_NOT_FOUND");
      expect(seen).not.toContain("Secret");
    } finally {
      clearInterval(publish);
      await reader.cancel();
    }
  });
});
