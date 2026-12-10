import { graphql } from "../generated/gql";

// The operations this UI sends. A document is a SCREAMING_SNAKE_CASE constant;
// codegen derives the PascalCase types (`HomeQuery`, `AddNoteMutation`).

export const HOME_QUERY = graphql(`
  query Home {
    me {
      id
      name
    }
    notes {
      id
      text
      author {
        name
      }
    }
  }
`);

export const ADD_NOTE_MUTATION = graphql(`
  mutation AddNote($text: String!) {
    addNote(text: $text) {
      id
    }
  }
`);
