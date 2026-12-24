import React from "react";
import Checkbox from "../../../components/checkbox/Checkbox";
import { useStore } from "@nanostores/react";
import {
  selectedStore,
  toggleIdSelection,
} from "../../../core/stores/selectedIdsStore";
import { DragIcon } from "./DnD";
import { $searchInput } from "../../../core/stores/searchStore";
import styles from "./entry.module.css";
import PlusIcon from "../../../assets/icons/Plus";
import { Keyword } from "../keywords/Keyword";
import { formatBiblatexYear } from "../../../utils/formatBiblatexDate";

type Reference = {
  citationKey: string;
  entryType: string;
  id: string;

  json: {
    title: string;
    author: string;
    year: string;
    date: string; //TODO: biblatex format if there is no year extraxt the year from the date
    keywords: string;
  };
};

type ReferenceItemProps = {
  view: boolean;
  refData: Reference;
  onClick: (event: React.MouseEvent<HTMLLIElement>, id: string) => void;
};

const ReferenceItem: React.FC<ReferenceItemProps> = ({
  view,
  refData,
  onClick,
}) => {
  const selectedState = useStore(selectedStore);
  const search = useStore($searchInput);

  // Helper function for search highlighting
  const highlightSearch = (text: string) => {
    const searchLower = search.toLowerCase();
    if (search) {
      const regex = new RegExp(`(${searchLower})`, "gi");
      const parts = text.split(regex);

      return (
        <>
          {parts.map((part, index) =>
            part.toLowerCase() === searchLower ? (
              <span
                key={index}
                style={{ backgroundColor: "yellow", color: "black" }}
              >
                {part}
              </span>
            ) : (
              part
            )
          )}
        </>
      );
    }
    return text;
  };

  const handleCheckboxClick = (event: React.ChangeEvent<HTMLInputElement>) => {
    event.stopPropagation();
    toggleIdSelection(refData.id, refData.citationKey);
  };

  const author = refData.json.author;
  const stringResponse = author ?? "No author found";

  const arrayResponse = stringResponse
    .split(",") //
    .map((s) => s.trim())
    .filter(Boolean);

  const presentingAuthor = arrayResponse[0];
  const rest = arrayResponse.length - 1;

  return (
    <li
      key={refData.id}
      role="option"
      aria-labelledby={`entry-${refData.id}`}
      aria-selected={selectedState.ids.includes(refData.id)}
      className={styles.Entry}
      tabIndex={0}
      onClick={(event) => onClick(event, refData.id)}
    >
      {view === false ? (
        <>
          <DragIcon id={refData.id} citationKey={refData.citationKey} />
          <Checkbox
            touchArea
            id={`entry-checkbox-${refData.id}`}
            label={`entry-${refData.json.title || refData.id || "No title"}`}
            onClick={(e) => e.stopPropagation()}
            onChange={handleCheckboxClick}
            checked={selectedState.ids.includes(refData.id)}
            labelVisible={false}
          />
          <div
            data-name="cell"
            className="self-stretch flex items-center"
            style={{
              flex: "1 0 150px",
              paddingLeft: 8,
              paddingRight: 8,
              borderRight: "1px solid var(--clr-border)",
            }}
          >
            <div className="flex items center">
              <div
                className={`${styles.TypeTag} mono fs-12`}
                style={{
                  marginRight: "16px",
                  backgroundColor:
                    refData.entryType === "article"
                      ? "var(--clr-article-background)"
                      : refData.entryType === "book"
                      ? "var(--clr-book-background)"
                      : undefined,
                  color:
                    refData.entryType === "article"
                      ? "var(--clr-article-text)"
                      : refData.entryType === "book"
                      ? "var(--clr-book-text)"
                      : "var(--clr-text-base)",
                }}
              >
                @{refData.entryType}
              </div>
              <span className="entry-title--sm line-clamp-1">
                {highlightSearch(refData.json.title || "")}
              </span>
            </div>
          </div>

          <div
            data-name="cell"
            className="self-stretch flex items-center"
            style={{
              flex: "0 1 150px",
              padding: "0 8px",
              borderRight: "1px solid var(--clr-border)",
            }}
          >
            <div
              className="flex items-center"
              style={{
                gap: "var(--spacing-8)",
              }}
            >
              <span
                className="line-clamp-1"
                style={{
                  fontSize: "var(--12px)",
                  color: "var(--clr-text-muted)",
                }}
              >
                {highlightSearch(presentingAuthor)}
              </span>
              {rest > 0 ? (
                <span
                  className="inline-flex items-center"
                  style={{
                    gap: "var(--spacing-2)",
                    padding: "2px 6px",
                    border: "1px solid var(--clr-border)",
                    borderRadius: "var(--br-md)",
                  }}
                >
                  <PlusIcon />
                  <span style={{ fontSize: "var(--12px)" }}>{rest}</span>
                </span>
              ) : null}
            </div>
          </div>
          <div
            data-name="cell"
            className="self-stretch flex items-center"
            style={{
              flexShrink: 1,
              padding: "0 8px",
              minWidth: 75,
            }}
          >
            {}
            <span className="fs-12">{highlightSearch(formatBiblatexYear(refData.json.year, refData.json.date))}</span>
          </div>
        </>
      ) : (
        <>
          <DragIcon id={refData.id} citationKey={refData.citationKey} />
          <Checkbox
            touchArea
            id={`entry-checkbox-${refData.id}`}
            label={`entry-${refData.json.title || refData.id || "No title"}`}
            onClick={(e) => e.stopPropagation()}
            onChange={handleCheckboxClick}
            checked={selectedState.ids.includes(refData.id)}
            labelVisible={false}
          />
          <div
            data-desc="cell"
            style={{ flex: "1", padding: "16px 24px 16px 8px" }}
          >
            <div>
              <div className="entry-title--lg" style={{ marginBottom: 2 }}>
                {highlightSearch(refData.json.title || "")}
              </div>
            </div>
            <div style={{ marginBottom: 8 }}>
              <div
                style={{
                  fontSize: "var(--12px)",
                  color: "var(--clr-text-muted)",
                }}
              >
                {highlightSearch(author)}
              </div>
            </div>
            <div
              className="flex items-center"
              style={{ gap: "var(--spacing-8)" }}
            >
              <div
                className={`${styles.TypeTag} mono fs-12`}
                style={{
                  backgroundColor:
                    refData.entryType === "article"
                      ? "var(--clr-article-background)"
                      : refData.entryType === "book"
                      ? "var(--clr-book-background)"
                      : undefined,
                  color:
                    refData.entryType === "article"
                      ? "var(--clr-article-text)"
                      : refData.entryType === "book"
                      ? "var(--clr-book-text)"
                      : "var(--clr-text-base)",
                }}
              >
                @{refData.entryType}
              </div>
              <span className="fs-12 fw-500">{highlightSearch(formatBiblatexYear(refData.json.year, refData.json.date))}</span>
              <div className="flex gap-4" style={{ flexWrap: "wrap" }}>
                {(Array.isArray(refData.json.keywords)
                  ? refData.json.keywords
                  : typeof refData.json.keywords === "string"
                  ? (refData.json.keywords as string)
                      .split(/[,;]+/)
                      .map((k) => k.trim())
                  : []
                ).map((keyword) => (
                  <Keyword
                    key={keyword.toLowerCase()}
                    id={keyword.toLowerCase()}
                    keyword={keyword.toLowerCase()}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </li>
  );
};

export default ReferenceItem;
