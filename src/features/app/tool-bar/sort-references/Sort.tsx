import React from "react";
import { useStore } from "@nanostores/react";
import {
  sortSignal,
  orderBy,
  updateSort,
  toggleOrderBy,
} from "../../../../core/stores/sortByStore";
import type { SortSignal } from "../../../../core/stores/sortByStore";
import SelectComponent, { Option } from "../../../../components/select/Select";
import { IconButton } from "../../../../components/button/Button";
import { SingleValue } from "react-select";
const Sort: React.FC = () => {
  const currentSortSignal = useStore(sortSignal);
  const currentOrderBy = useStore(orderBy);
  const sortOptions: SortSignal[] = ["title", "author", "created", "date"];
  const sortLabels: Record<SortSignal, string> = {
    title: "Title",
    author: "Author",
    created: "Created",
    date: "Date",
  };
  const selectOptions: Option[] = sortOptions.map((option) => ({
    value: option,
    label: sortLabels[option],
  }));

  const handleSortOptionSelect = (selected: SortSignal) => {
    if (selected) {
      updateSort(selected);
    }
  };

  const handleToggleOrder = () => {
    toggleOrderBy();
  };

  return (
    <div className="flex gap-2 items-center">
      <label htmlFor="sort-id" className="fs-14" style={{ marginRight: 4 }}>
        {"Sorted by:"}
      </label>
      <SelectComponent
        inputId="sort-id"
        options={selectOptions}
        value={selectOptions.find((o) => o.value === currentSortSignal) || null}
        noOptionsMessage={"No options"}
        onChange={(newValue) => {
          const selected = newValue as SingleValue<Option>;
          if (selected) {
            handleSortOptionSelect(selected.value as SortSignal);
          }
        }}
        size="md"
        width="118px"
      />

      <IconButton
        label={currentOrderBy === "asc" ? "Descending" : "Ascending"}
        size="md"
        style={{ border: "none" }}
        onClick={handleToggleOrder}
        icon={
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m3 16 4 4 4-4" />
            <path d="M7 20V4" />
            <path d="m21 8-4-4-4 4" />
            <path d="M17 4v16" />
          </svg>
        }
      />
    </div>
  );
};

export default Sort;
