import React, { useRef, DragEventHandler } from "react";
import { useStore } from "@nanostores/react";
import {
  selectedStore,
  toggleIdSelection,
} from "../../../core/stores/selectedIdsStore";
import {
  clearDraggedIds,
  writeDraggedIds,
} from "../../../core/stores/dragIdsStore";
import DragHandle from "../../../assets/icons/DragHandle";
import styles from "./entry.module.css";

type DragIconProps = {
  id: string;
  citationKey: string;
};

export const DragIcon: React.FC<DragIconProps> = ({ id, citationKey }) => {
  const selectedState = useStore(selectedStore);
  const draggableElement = useRef<HTMLDivElement>(null);

  const handleDragStart: DragEventHandler<HTMLDivElement> = (event) => {
    if (!selectedState.ids.includes(id)) {
      toggleIdSelection(id, citationKey);
    }

    const ids = selectedStore.get().ids.includes(id)
      ? selectedStore.get().ids
      : [...selectedStore.get().ids, id];

    writeDraggedIds(event.dataTransfer, ids);

    const dragImage = document.createElement("div");
    dragImage.innerText = `Move ${ids.length} ${
      ids.length > 1 ? "entries" : "entry"
    }`;
    dragImage.style.position = "absolute";
    dragImage.style.backgroundColor = "black";
    dragImage.style.color = "white";
    dragImage.style.padding = "15px";
    dragImage.style.border = "1px solid #ccc";
    dragImage.style.borderRadius = "6px";
    dragImage.style.pointerEvents = "none";
    dragImage.style.top = "-1000px";
    dragImage.style.zIndex = "1000";

    document.body.appendChild(dragImage);
    event.dataTransfer?.setDragImage(dragImage, 0, 0);

    window.setTimeout(() => {
      if (dragImage.parentNode) {
        dragImage.parentNode.removeChild(dragImage);
      }
    }, 1000);
  };

  const handleDragEnd: DragEventHandler<HTMLDivElement> = () => {
    window.setTimeout(() => {
      clearDraggedIds();
    }, 0);
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      ref={draggableElement}
      className={styles.DragHandle}
      aria-label={`Drag ${citationKey}`}
      role="button"
    >
      <DragHandle />
    </div>
  );
};
