import { Cross1Icon } from "@radix-ui/react-icons";
import { $searchInput } from "../../../core/stores/searchStore";
import { useStore } from "@nanostores/react";
import { useEffect, useRef, useState } from "react";
import styles from "./search.module.css";
import { IconButton } from "../../../components/button/Button";
import Keywords from "../keywords/Keywords";

const SEARCH_OFFSET_MS = 250;

export default function Search() {
  const currentSearch = useStore($searchInput);
  const [currentSearchState, setCurrentSearchState] = useState(currentSearch);
  const offsetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applySearch = (value: string) => {
    if (offsetTimer.current) {
      clearTimeout(offsetTimer.current);
      offsetTimer.current = null;
    }
    $searchInput.set(value);
  };

  useEffect(() => {
    offsetTimer.current = setTimeout(() => {
      $searchInput.set(currentSearchState);
      offsetTimer.current = null;
    }, SEARCH_OFFSET_MS);

    return () => {
      if (offsetTimer.current) {
        clearTimeout(offsetTimer.current);
        offsetTimer.current = null;
      }
    };
  }, [currentSearchState]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    applySearch(currentSearchState);
  };

  const handleClear = () => {
    setCurrentSearchState("");
    applySearch("");
  };

  return (
    <div className={styles.Searchbar}>
      <form onSubmit={handleSubmit}>
        <input
          className="search-input"
          name="search"
          type="text"
          placeholder={"Search project"}
          value={currentSearchState}
          onChange={(e) => {
            setCurrentSearchState(e.currentTarget.value);
          }}
        />
        <IconButton
          label={"Clear search"}
          size="md"
          type="button"
          style={{
            order: 2,
            visibility: currentSearchState ? "visible" : "hidden",
            border: "none",
          }}
          icon={<Cross1Icon />}
          onClick={handleClear}
        />
        <IconButton
          label={"Submit search"}
          size="md"
          type="submit"
          style={{ order: 1, border: "none" }}
          icon={
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21 21-4.34-4.34" />
              <circle cx="11" cy="11" r="8" />
            </svg>
          }
        />
      </form>
      <Keywords embedded />
    </div>
  );
}
