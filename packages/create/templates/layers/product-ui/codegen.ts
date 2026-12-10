import type { CodegenConfig } from "@graphql-codegen/cli";

// `bun run generate` writes app/generated/ from schema.graphql (the committed
// copy of the API's) and the `graphql(...)` documents under app/. The
// documents are typed: a field the schema does not have fails the typecheck.
const config: CodegenConfig = {
  schema: "schema.graphql",
  documents: ["app/**/*.{ts,tsx}", "!app/generated/**"],
  generates: {
    "app/generated/": {
      preset: "client",
      presetConfig: { fragmentMasking: false },
      config: { useTypeImports: true },
    },
  },
};

export default config;
