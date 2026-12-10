import type { CodegenConfig } from "@graphql-codegen/cli";

// `bun run generate` writes src/generated/resolvers.ts from schema.graphql:
// the schema's types and `Resolvers`, whose context is the app's own
// (`Context`, src/context.ts) and whose `Note` and `Organisation` are the
// records the store holds, so a resolver returns the record and
// `Note.author` reads it.
const config: CodegenConfig = {
  schema: "schema.graphql",
  generates: {
    "src/generated/resolvers.ts": {
      plugins: ["typescript", "typescript-resolvers"],
      config: {
        contextType: "../context#Context",
        mappers: {
          Note: "../store#NoteRecord",
          Organisation: "../store#OrganisationView",
        },
        useTypeImports: true,
        useIndexSignature: true,
      },
    },
  },
};

export default config;
