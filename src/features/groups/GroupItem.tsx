import React, { useState } from "react";
import { setListState } from "../../core/stores/listStore";
import styles from "./groups.module.css";
import { useStore } from "@nanostores/react";
import { useMutation } from "../../core/local/client";
import { selectedStore, resetIds } from "../../core/stores/selectedIdsStore";
import { clearDraggedIds, readDraggedIds } from "../../core/stores/dragIdsStore";
import { AddToListMutation } from "../../core/graphql/mutations";
import { IconButton } from "../../components/button/Button";
import DeleteListItemDialog from "./lists-settings/DeleteListItemDialog";
import RenameGroup from "./lists-settings/RenameListItemDialog";
interface GroupItemProps {
  group: { id: string; name: string };
  activeGroupId: string | null;
  hoveredGroupId: string | null;
  setActiveGroupId: (id: string) => void;
  setHoveredGroupId: React.Dispatch<React.SetStateAction<string | null>>;

  listId: string;
  listName: string;
}

const GroupItem: React.FC<GroupItemProps> = ({
  group,
  activeGroupId,
  setActiveGroupId,
  setHoveredGroupId,
  listId,
  listName,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const selectedState = useStore(selectedStore);
  const [, addToList] = useMutation(AddToListMutation);
  const [isRenaming, setIsRenaming] = useState(false);

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (!listId) return;

    const draggedIds = readDraggedIds(e.dataTransfer);
    const refIds = draggedIds.length > 0 ? draggedIds : selectedState.ids;
    if (refIds.length === 0) return;

    const result = await addToList(
      { listId, refIds },
      { additionalTypenames: ["List", "Reference", "Project"] }
    );

    clearDraggedIds();

    if (result.error) {
      // Convert error to string to prevent React rendering errors
      const errorMessage = result.error.message || String(result.error);
      window.alertToast(`Oh no! ${errorMessage}`, "error");
    } else {
      // Ensure groupName is always a valid non-empty string
      const groupName = (listName && String(listName).trim()) || "Groups";
      const count = refIds.length;
      const message = `${count} ${count === 1 ? "item" : "items"} added to '${groupName}'`;
      window.alertToast(message, "success");
      resetIds();
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };
  return (
    <>
      {isRenaming ? (
        <RenameGroup
          id={group.id}
          oldName={group.name}
          setIsRenaming={setIsRenaming}
        />
      ) : (
        <li
          key={group.id ?? "all"}
          className={styles.GroupItem}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          style={{
            position: "relative",
            backgroundColor:
              group.id === activeGroupId && isDragOver
                ? "var(--clr-primary-hover-light)"
                : group.id === activeGroupId
                ? "var(--clr-primary-background)"
                : isDragOver
                ? "var(--clr-primary-hover-light)"
                : "",
            borderLeft:
              group.id === activeGroupId
                ? "1px solid var(--clr-primary-background)"
                : "1px solid var(--clr-border)",
            color:
              group.id === activeGroupId
                ? "var(--clr-primary-text-base)"
                : isDragOver
                ? "var(--clr-hover-text)"
                : "",
          }}
        >
          <button
            id={group.name}
            aria-haspopup="listbox"
            aria-controls={`entries-container-${group.name}`}
            aria-expanded={group.id === activeGroupId}
            onClick={() => {
              setActiveGroupId(group.id);
              setListState(group.id, group.name);
            }}
            onMouseEnter={() => setHoveredGroupId(group.id)}
            onMouseLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setHoveredGroupId(null);
              }
            }}
            className={styles.GroupItemButton}
            style={{
              color:
                group.id === activeGroupId
                  ? "var(--clr-primary-text-base)"
                  : isDragOver
                  ? "var(--clr-hover-text)"
                  : "",
            }}
          >
            {group.name}
          </button>
          <div className="flex gap-2" style={{ paddingRight: 4 }}>
            <IconButton
              onClick={() => setIsRenaming(true)}
              label={`Rename ${group.name}`}
              size="sm"
              style={{
                borderRadius: "50%",
                border: "1px solid var(--clr-border)",
              }}
              icon={
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 15 15"
                  fill={
                    "var(--clr-text-base)"
                  }
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M11.8536 1.14645C11.6583 0.951184 11.3417 0.951184 11.1465 1.14645L3.71455 8.57836C3.62459 8.66832 3.55263 8.77461 3.50251 8.89155L2.04044 12.303C1.9599 12.491 2.00189 12.709 2.14646 12.8536C2.29103 12.9981 2.50905 13.0401 2.69697 12.9596L6.10847 11.4975C6.2254 11.4474 6.3317 11.3754 6.42166 11.2855L13.8536 3.85355C14.0488 3.65829 14.0488 3.34171 13.8536 3.14645L11.8536 1.14645ZM4.42166 9.28547L11.5 2.20711L12.7929 3.5L5.71455 10.5784L4.21924 11.2192L3.78081 10.7808L4.42166 9.28547Z"
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                  ></path>
                </svg>
              }
            />
            <DeleteListItemDialog
              id={group.id}
              groupName={group.name}
              active={group.id === activeGroupId}
            />
          </div>
        </li>
      )}
    </>
  );
};

export default GroupItem;
