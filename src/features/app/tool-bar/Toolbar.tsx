import React from "react";
import Checkbox from "../../../components/checkbox/Checkbox";
import Sort from "./sort-references/Sort";
import Pagination from "./Pagination";
import { useStore } from "@nanostores/react";
import {
  selectedStore,
  resetIds,
  setAllIdsActive,
} from "../../../core/stores/selectedIdsStore";
import CopyToAnotherProject from "./icon-buttons/CopyToAnotherProject";
import CiteItems from "./icon-buttons/CiteItems";
import DeleteItems from "./icon-buttons/DeleteItems";
import ViewToggle from "../viewToggle/ViewToggle";
import AddReferenceMenu from "./AddReferenceMenu";
export const Toolbar = ({
  isViewExtended,
  setIsViewExtended,
}: {
  isViewExtended: boolean;
  setIsViewExtended: React.Dispatch<React.SetStateAction<boolean>>;
}) => {
  const { selectedIdsCount, allIdsCount } = useStore(selectedStore);
  return (
    <>
      <div className="flex items-center" style={{ gap: "var(--spacing-4)", flexWrap: "wrap" }}>
        <Checkbox
          id="Select all"
          labelVisible
          button
          checked={selectedIdsCount === allIdsCount && allIdsCount !== 0}
          indeterminate={
            selectedIdsCount > 0 && selectedIdsCount !== allIdsCount
          }
          label={
            selectedIdsCount === 0
              ? "Select all"
              : selectedIdsCount + " " + "selected"
          }
          onChange={() => {
            if (selectedIdsCount > 0) {
              resetIds();
            } else {
              setAllIdsActive();
            }
          }}
        />
        <CopyToAnotherProject disabled={selectedIdsCount === 0} />
        <CiteItems disabled={selectedIdsCount === 0} />
        <DeleteItems disabled={selectedIdsCount === 0} />
        <AddReferenceMenu />
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--spacing-16)",
        }}
      >
        <Pagination />
        <Sort />
        <ViewToggle view={isViewExtended} setView={setIsViewExtended} />
      </div>
    </>
  );
};
