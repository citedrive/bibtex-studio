import React, { useEffect, UIEvent, Ref } from "react";
import { useLocalData } from "../../../core/local/hooks";
import { filterReferences, loadProject } from "../../../core/local/store";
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

  const offset = (currentPage - 1) * pageSize;
  const created =
    sortState === "created"
      ? Ordering.ASC_NULLS_FIRST
      : sortState === "-created"
      ? Ordering.DESC_NULLS_FIRST
      : null;
  const title =
    sortState === "title"
      ? Ordering.ASC_NULLS_FIRST
      : sortState === "-title"
      ? Ordering.DESC_NULLS_FIRST
      : null;
  const author =
    sortState === "author"
      ? Ordering.ASC_NULLS_FIRST
      : sortState === "-author"
      ? Ordering.DESC_NULLS_FIRST
      : null;
  const date =
    sortState === "date"
      ? Ordering.ASC_NULLS_FIRST
      : sortState === "-date"
      ? Ordering.DESC_NULLS_FIRST
      : null;
  const listId = list.listId === "" ? null : list.listId;

  const { data, fetching, error } = useLocalData(
    async () => {
      const project = await loadProject(uuid || "");
      const filtered = filterReferences(project, {
        listId,
        search,
        tags,
        entryType,
        created,
        author,
        title,
        date,
      });
      return {
        total: filtered.length,
        references: filtered.slice(offset, offset + pageSize),
      };
    },
    [uuid, listId, search, tags, entryType, created, author, title, date, offset, pageSize],
    !uuid,
  );

  useEffect(() => {
    if (data) {
      setTotalItems(data.total);
    }
  }, [data]);

  useEffect(() => {
    resetPagination();
  }, [uuid, list.listId, search, tags, entryType, sortState]);

  useEffect(() => {
    if (data) {
      const newIds = data.references.map((reference) => reference.id);
      const newKeys = data.references.map((reference) => reference.citationKey);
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

  if (!data || data.references.length === 0)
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
          <p>{search ? "No search results." : "No entries yet."}</p>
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
      {data.references.map((reference, index) => (
        <ReferenceItem
          view={view}
          key={index}
          refData={{
            id: reference.id,
            citationKey: reference.citationKey,
            entryType: reference.entryType,
            json: {
              title: reference.json.title ?? "",
              author: reference.json.author ?? "",
              year: reference.json.year ?? "",
              date: reference.json.date ?? "",
              keywords: reference.json.keywords ?? "",
            },
          }}
          onClick={handleClick}
        />
      ))}
    </ul>
  );
};

export default ReferenceList;
