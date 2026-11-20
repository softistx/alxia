import { createSchema } from "@softistx/graxia";
import typeDefs from "../schema.graphql" with { type: "text" };
import type { Context } from "./context";
import type { Resolvers } from "./generated/resolvers";
import { resolvers } from "./resolvers";

// Curried: the context type is written once, `resolvers` infers.
export const schema = createSchema<Context, Resolvers>()({
  typeDefs,
  resolvers,
});
