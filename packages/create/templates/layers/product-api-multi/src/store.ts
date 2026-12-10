import { createPubSub } from "@softistx/graxia";

export interface UserRecord {
  id: string;
  name: string;
}

export interface OrganisationRecord {
  id: string;
  name: string;
}

export type Role = "owner" | "member";

/** An organisation as one viewer sees it: with the viewer's own role. */
export interface OrganisationView extends OrganisationRecord {
  role: Role;
}

/** Every note belongs to one organisation: read it through `scoped()` only. */
export interface NoteRecord {
  id: string;
  organisationId: string;
  text: string;
  authorId: string;
}

// An in-memory store, for the example: swap it for your database.
export const db = {
  users: new Map<string, UserRecord>([["1", { id: "1", name: "Ada" }]]),
  // Bearer tokens and the user each one is: for development. Use a real
  // session or a JWT (`@softistx/alxia-jwt`'s `bearer`) outside it.
  tokens: new Map([["ada-token", "1"]]),
  organisations: new Map<string, OrganisationRecord>(),
  // The role of each member, by organisation id then user id. A user with no
  // entry is not a member: that is the whole membership check.
  memberships: new Map<string, Map<string, Role>>(),
  notes: [] as NoteRecord[],
};

export type Db = typeof db;

// What a subscription streams: `addNote` publishes, `noteAdded` subscribes
// (and keeps the notes of its own organisation). One process only: across
// several, back it with a broker.
export const pubsub = createPubSub<{ noteAdded: [NoteRecord] }>();

// How many times the store was asked for users: a stand-in for a database's
// query log. `findUsers` is one query however many ids it is given.
export const queries = { users: 0 };

// The batch behind `loaders.user` (src/loaders.ts): one `WHERE id IN (...)` in
// a database. It answers each id in order, an Error for one that is missing.
export async function findUsers(
  ids: readonly string[],
): Promise<(UserRecord | Error)[]> {
  queries.users += 1;
  return ids.map((id) => db.users.get(id) ?? new Error(`No user ${id}`));
}
