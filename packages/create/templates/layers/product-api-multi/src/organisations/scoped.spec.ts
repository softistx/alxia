import { describe, expect, test } from "bun:test";
import { type Db, db } from "../store";
import { createOrganisation, requireMember } from "./organisations";
import { scoped } from "./scoped";

const user = (id: string) => ({ id, name: id });

describe("scoped", () => {
  test("every read and write stays inside its organisation", () => {
    const store: Db = { ...db, notes: [] };
    const one = scoped(store, "one");
    const two = scoped(store, "two");
    const first = one.notes.add("In one", "u1");
    const second = two.notes.add("In two", "u2");
    expect(one.notes.list()).toEqual([first]);
    expect(two.notes.list()).toEqual([second]);
    // An id of the other organisation is not found, to read or to write.
    expect(one.notes.get(second.id)).toBeUndefined();
    expect(one.notes.update(second.id, "Hijacked")).toBeUndefined();
    expect(second.text).toBe("In two");
    expect(one.notes.update(first.id, "Edited")?.text).toBe("Edited");
  });

  test("requireMember hands the scope to a member only, and refuses the rest alike", () => {
    const store: Db = {
      ...db,
      organisations: new Map(),
      memberships: new Map(),
    };
    const org = createOrganisation(store, user("ada"), "Acme");
    expect(requireMember(store, user("ada"), org.id).role).toBe("owner");
    for (const [who, id] of [
      [user("bob"), org.id],
      [user("ada"), "unknown"],
    ] as const) {
      expect(() => requireMember(store, who, id)).toThrow(
        "No such organisation",
      );
    }
    expect(() => requireMember(store, null, org.id)).toThrow("Sign in first");
  });

  test("no file but the store and scoped.ts reads `db.notes`", async () => {
    const offenders: string[] = [];
    for await (const path of new Bun.Glob("**/*.ts").scan({ cwd: "src" })) {
      if (
        path.endsWith(".spec.ts") ||
        path.startsWith("generated/") ||
        path === "store.ts" ||
        path === "organisations/scoped.ts"
      ) {
        continue;
      }
      if (/\bdb\.notes\b/.test(await Bun.file(`src/${path}`).text())) {
        offenders.push(path);
      }
    }
    expect(offenders).toEqual([]);
  });
});
