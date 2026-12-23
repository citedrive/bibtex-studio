import { gql } from "../local/gql";

export const DeleteProjectMutation = gql`
  mutation ($id: String!) {
    deleteProject(id: $id) {
      ... on DeleteResult {
      __typename
      message
      success
    }
    }
  }
`;

export const CopyToProjectMutation = gql`
  mutation ($projectId: String!, $refIds: [String!]!) {
    copyReferenceToProject(projectId: $projectId, refIds: $refIds) {
     ... on OperationInfo {
      __typename
      messages {
        message
        field
        kind
        code
      }
    }
    }
  }
`;

export const AddToListMutation = gql`
  mutation ($listId: String!, $refIds: [String!]!) {
    addToList(listId: $listId, refIds: $refIds) {
      ... on List {
        id
      }
    }
  }
`;

export const NewProjectMutation = gql`
  mutation ($name: String!, $projectType: String!) {
    createProject(name: $name, projectType: $projectType) {
      ... on Project {
      __typename
      id
      name
    }
    }
  }
`;

export const UpdateProjectMutation = gql`
  mutation ($id: String!, $name: String!) {
    updateProject(id: $id, name: $name, projectType: "2") {
      ... on Project {
      id
      name
    }
    }
  }
`;

export const CloneProjectMutation = gql`
  mutation ($id: String!, $name: String!) {
    cloneProject(id: $id, newName: $name) {
      ... on Project {
          id
          name
        }
    }
  }`;

export const ImportBibMutation = gql`
  mutation($project: String, $bibtex: String!, $listId: String) {
    importBulkBibtex(bibtex: $bibtex, project: $project, listId: $listId) {
      ... on ImportResult {
        __typename
        errors
        success
      }
    }
  }
`;

export const UpdateBibtexEntry = gql`
mutation($id: String!, $bibtex: String!) {
    updateBibtexEntry(bibtex: $bibtex, id: $id) {
    ... on Reference {
      id
    }
    ... on OperationInfo {
      __typename
      messages {
        message
      }
    }
  }
  }
`;

export const DeleteRefMutation = gql`
      mutation($ids: [String!]!){
              deleteReference(ids: $ids)
            {
               ... on DeleteResult {
                  __typename
                  message
                  success
                }
            }
            }
`;

export const RemoveReferenceFromListMutation = gql`
      mutation($refIds: [String!]!, $listId: String!){
        removeFromList(listId: $listId, refIds: $refIds) {
    ... on List {
      id
      name
    }
  }
            }
`;

export const CreateListMutation = gql`
        mutation ($project: String!,  $name: String!) {
        createList(project: $project, name: $name, index: 0) {
         ... on List {
      id
      name
    }
        }
        }
`;

export const RenameListMutation = gql`
  mutation($name: String!, $id: String!){
                  updateList(name: $name, id: $id){
                    ... on List {
                      id
                      name
                    }
                  }
                }
`;

export const DeleteListMutation = gql`
mutation ($id: String!) {
  deleteList(id: $id) {
    ... on DeleteResult {
      __typename
      success
      message
    }
  }
}
`;
