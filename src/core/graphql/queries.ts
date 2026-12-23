import { gql } from "../local/gql";

export const ProjectsQuery = gql`
  query ($id: UUID)  {
    projects(filters: {id: {exact: $id}}) {
      id
      name
      created
      shareLink
      entriesCount
      permissions {
        permissions
        user {
          id
          username
          email
        }
      }
      listSet {
        id
        name
      }
      creator {
        pk
      }
    }
  }
`;

export const ReferencesCountQuery = gql`
query ($projectID: String, $listId: String, $search: String, $tags: String, $entryType: String) {
  references(filters: {projectId: $projectID, listId: $listId, search: $search, tags: $tags, entryType: $entryType}) {
    id
  }
}
`;

export const TableQuery = gql`
query ($projectID: String, $listId: String, $limit: Int, $offset: Int, $search: String, $tags: String, $entryType: String, $created: Ordering , $author: Ordering , $title: Ordering , $date: Ordering) {
  references(filters: {projectId: $projectID,  listId: $listId, search: $search,  tags: $tags, entryType: $entryType}, order: {created: $created, author: $author, title: $title, date: $date}, pagination: {limit: $limit, offset: $offset}) {
    id
    json
    citationKey
    entryType
  }
}
`;

export const ReferenceQuery = gql`
query ($id: UUID) {
  references(filters: {id: {exact: $id}}) {
    json
    citationKey
    entryType
  }
}
`;

export const TagsQuery = gql`
  query($projectID: String) {
    tags(filters: {projectId: $projectID}) {
      id
      name
    }
  }
`;

export const EntryTypesQuery = gql`
  query($projectID: String) {
    references(filters: {projectId: $projectID}) {
      entryType
    }
  }
`;

export const ListsQuery = gql`
  query ($id: UUID)  {
    projects(filters: {id: {exact: $id}}) {
      listSet {
        id
        name
      }
    }
  }
`;
