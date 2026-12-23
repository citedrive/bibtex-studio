import React, { useMemo, useEffect, UIEvent, Ref } from "react";
import { TableQuery, ReferencesCountQuery } from "../../../core/graphql/queries";
import { useQuery } from "../../../core/local/client";
import { setAllIds } from "../../../core/stores/selectedIdsStore";
import { setTotalItems, usePagination, resetPagination } from "../../../core/stores/paginationStore";
import ReferenceItem from "./ReferenceItem";
import { listStore } from "../../../core/stores/listStore";
import { useParams } from "react-router-dom";
import { useStore } from "@nanostores/react";
import { tagStringStore } from "../../../core/stores/tagStore";
import { entryTypeStringStore } from "../../../core/stores/entryTypeStore";
import { $searchInput } from "../../../core/stores/searchStore";
import { currentSortSignal } from "../../../core/stores/sortByStore";
import Spinner from "../../../components/spinner/Spinner";
type Reference = {
  citationKey: string;
  entryType: string;
  id: string;

  json: {
    title: string;
    author: string;
    year: string;
    date: string; 
    keywords: string;
  };
};

type ReferenceListProps = {
  ref: Ref<HTMLUListElement>;
  view: boolean;
  length: number;
  handleClick: (event: React.MouseEvent<HTMLLIElement>, id: string) => void;
  handleScroll: (event: UIEvent<HTMLUListElement>) => void;
};

enum Ordering {
  ASC = "ASC",
  ASC_NULLS_FIRST = "ASC_NULLS_FIRST",
  ASC_NULLS_LAST = "ASC_NULLS_LAST",
  DESC = "DESC",
  DESC_NULLS_FIRST = "DESC_NULLS_FIRST",
  DESC_NULLS_LAST = "DESC_NULLS_LAST",
}

const ReferenceList: React.FC<ReferenceListProps> = ({
  ref,
  view,
  handleClick,
  handleScroll,
}) => {
  const { uuid } = useParams();
  const list = useStore(listStore);
  const search = useStore($searchInput);
  const sortState = useStore(currentSortSignal);
  const tags = useStore(tagStringStore);
  const entryType = useStore(entryTypeStringStore);
  const { currentPage, pageSize } = usePagination();

  // Calculate offset for pagination
  const offset = (currentPage - 1) * pageSize;

  // Query for total count
  const [countResult] = useQuery({
    query: ReferencesCountQuery,
    variables: {
      projectID: uuid || null,
      listId: list.listId === "" ? null : list.listId,
      search,
      tags,
      entryType,
    },
  });

  // Query for paginated references
  const [result] = useQuery({
    query: TableQuery,
    context: useMemo(() => ({ additionalTypenames: ["Reference"] }), []),
    variables: {
      limit: pageSize,
      offset,
      deleted: false,
      projectID: uuid || null,
      created:
        sortState === "created"
          ? Ordering.ASC_NULLS_FIRST
          : sortState === "-created"
          ? Ordering.DESC_NULLS_FIRST
          : null,
      title:
        sortState === "title"
          ? Ordering.ASC_NULLS_FIRST
          : sortState === "-title"
          ? Ordering.DESC_NULLS_FIRST
          : null,
      author:
        sortState === "author"
          ? Ordering.ASC_NULLS_FIRST
          : sortState === "-author"
          ? Ordering.DESC_NULLS_FIRST
          : null,
      date:
        sortState === "date"
          ? Ordering.ASC_NULLS_FIRST
          : sortState === "-date"
          ? Ordering.DESC_NULLS_FIRST
          : null,
      tags,
      entryType,
      search,
      listId: list.listId === "" ? null : list.listId,
    },
  });

  const { data, fetching, error } = result;
  const { data: countData } = countResult;

  // Update total items when count data changes
  useEffect(() => {
    if (countData?.references) {
      setTotalItems(countData.references.length);
    }
  }, [countData]);

  // Reset pagination when filters change, but preserve total items until new count is loaded
  useEffect(() => {
    resetPagination(); // This now preserves totalItems while resetting currentPage
  }, [uuid, list.listId, search, tags, entryType, sortState]);

  useEffect(() => {
    if (data) {
      const newIds = data.references.map(
        (reference: { id: string }) => reference.id
      );
      const newKeys = data.references.map(
        (reference: { citationKey: string }) => reference.citationKey
      );
      setAllIds(newIds, newKeys);
    }
  }, [data]);

  if (error) return <p>{"Oh no..."} {error.message}</p>;

  if (fetching)
    return (
      <div
        className="flex items-start justify-center"
        style={{ flex: 1, paddingTop: 24 }}
      >
        <Spinner size="md" />
      </div>
    );

  if (data.references.length === 0)
    return (
      <div className="flex-1 grid place-center">
        <div
          className="relative grid place-center"
          style={{
            width: 380,
            padding: 16,
            border: "1px solid var(--clr-border)",
            borderRadius: "var(--br-md)",
            marginBottom: "140px",
          }}
        >
          <p>{"No entries yet."}</p>
          <div className="absolute"></div>
        </div>
      </div>
    );

  return (
    <ul
      ref={ref}
      id="entries-container"
      role="listbox"
      aria-multiselectable="true"
      className="reference_list"
      style={{
        paddingBottom: "180px",
        overflowY: "auto",
        width: "100%",
      }}
      onScroll={handleScroll}
    >
      {data.references.map((ref: Reference, index: number) => (
        <ReferenceItem
          view={view}
          key={index}
          refData={ref}
          onClick={handleClick}
        />
      ))}
    </ul>
  );
};

export default ReferenceList;
