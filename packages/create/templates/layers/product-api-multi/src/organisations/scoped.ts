import type { Db, NoteRecord } from "../store";

/**
 * The tenant's data: every read and write of an organisation's notes goes
 * through this, so a query cannot reach another organisation's rows, and a
 * note id from another organisation is simply not found. Nothing else reads
 * `db.notes` (`scoped.spec.ts` fails when something does).
 *
 * It does not check who asks: `requireMember` (organisations.ts) does, and
 * hands this out only to a member. Swap the arrays for your database and keep
 * the `organisationId` filter on every query.
 */
export function scoped(db: Db, organisationId: string) {
  const mine = (note: NoteRecord) => note.organisationId === organisationId;
  const get = (id: string) => db.notes.find((n) => n.id === id && mine(n));
  return {
    organisationId,
    notes: {
      list: () => db.notes.filter(mine),
      get,
      add(text: string, authorId: string): NoteRecord {
        const note = {
          id: String(db.notes.length + 1),
          organisationId,
          text,
          authorId,
        };
        db.notes.push(note);
        return note;
      },
      update(id: string, text: string): NoteRecord | undefined {
        const note = get(id);
        if (note !== undefined) note.text = text;
        return note;
      },
    },
  };
}

export type Scoped = ReturnType<typeof scoped>;
