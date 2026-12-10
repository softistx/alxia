import { graphql } from "../generated/gql";

// The operations this UI sends. A document is a SCREAMING_SNAKE_CASE constant;
// codegen derives the PascalCase types (`OrganisationsQuery`, ...). Every
// organisation operation carries the organisation's id from the URL.

export const ORGANISATIONS_QUERY = graphql(`
  query Organisations {
    organisations {
      id
      name
      role
    }
  }
`);

export const CREATE_ORGANISATION_MUTATION = graphql(`
  mutation CreateOrganisation($name: String!) {
    createOrganisation(name: $name) {
      id
    }
  }
`);

export const NOTES_QUERY = graphql(`
  query Notes($organisationId: ID!) {
    notes(organisationId: $organisationId) {
      id
      text
      author {
        name
      }
    }
  }
`);

export const ADD_NOTE_MUTATION = graphql(`
  mutation AddNote($organisationId: ID!, $text: String!) {
    addNote(organisationId: $organisationId, text: $text) {
      id
    }
  }
`);
