import type { Resolvers } from "./generated/resolvers";
import {
  createOrganisation,
  organisationsOf,
  refuse,
  requireMember,
  requireViewer,
  roleOf,
} from "./organisations/organisations";
import { type NoteRecord, pubsub } from "./store";

// `Resolvers` is generated from schema.graphql: a field the schema lacks, or
// a return the schema's type refuses, is a compile error.
//
// Every tenant operation starts with `requireMember`: the guard first, then
// the organisation's data through its `scope`. Never read the notes collection here.
export const resolvers: Resolvers = {
  Query: {
    me: (_, __, { viewer }) => viewer,
    organisations: (_, __, { db, viewer }) =>
      organisationsOf(db, requireViewer(viewer).id),
    notes: (_, { organisationId }, { db, viewer }) =>
      requireMember(db, viewer, organisationId).scope.notes.list(),
    note: (_, { organisationId, id }, { db, viewer }) =>
      requireMember(db, viewer, organisationId).scope.notes.get(id) ?? null,
  },
  Mutation: {
    createOrganisation: (_, { name }, { db, viewer }) =>
      createOrganisation(db, viewer, name),
    addNote: (_, { organisationId, text }, { db, viewer }) => {
      const { scope } = requireMember(db, viewer, organisationId);
      const note = scope.notes.add(text, requireViewer(viewer).id);
      void pubsub.publish("noteAdded", note);
      return note;
    },
    updateNote: (_, { organisationId, id, text }, { db, viewer }) => {
      const { scope } = requireMember(db, viewer, organisationId);
      return (
        scope.notes.update(id, text) ??
        refuse("NOTE_NOT_FOUND", "No such note in this organisation")
      );
    },
  },
  Subscription: {
    noteAdded: {
      // The guard runs before the first event, then again on each one: a
      // stream outlives the request that opened it, so a viewer removed from
      // the organisation meanwhile stops receiving (the stream ends). Only
      // this organisation's notes pass the filter.
      subscribe: async function* (_, { organisationId }, { db, viewer }) {
        const { id } = requireViewer(viewer);
        requireMember(db, viewer, organisationId);
        for await (const note of pubsub.subscribe("noteAdded")) {
          if (roleOf(db, organisationId, id) === null) return;
          if (note.organisationId === organisationId) yield note;
        }
      },
      resolve: (note: NoteRecord) => note,
    },
  },
  Note: {
    // The notes of one query load their authors in one batch (N+1 otherwise).
    author: (note, _, { loaders }) => loaders.user.load(note.authorId),
  },
};
