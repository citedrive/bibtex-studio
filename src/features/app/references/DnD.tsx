import React, { useRef, DragEventHandler } from "react";
import { useStore } from "@nanostores/react";
import {
  selectedStore,
  toggleIdSelection,
} from "../../../core/stores/selectedIdsStore";
import DragHandle from "../../../assets/icons/DragHandle";
import styles from "./entry.module.css"

type DragIconProps = {
  id: string;
  citationKey: string;
};

export const DragIcon: React.FC<DragIconProps> = ({ id, citationKey }) => {
  const selectedState = useStore(selectedStore);
  const draggableElement = useRef<HTMLDivElement>(null);

  const handleCheckboxClick = (id: string, key: string) => {
    toggleIdSelection(id, key);
  };

  const handleDrag: DragEventHandler<HTMLDivElement> = () => {};

  const handleDragStart: DragEventHandler<HTMLDivElement> = (event) => {
    let set = 0;
    if (!selectedState.ids.includes(id)) {
      handleCheckboxClick(id, citationKey);
      set = 1;
    }

    const dragImage = document.createElement("div");
    dragImage.innerText = `Move ${selectedState.ids.length + set} ${
      selectedState.ids.length + set > 1 ? "entries" : "entry"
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

    setTimeout(() => {
      document.body.removeChild(dragImage);
    }, 10000);
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      ref={draggableElement}
      className={styles.DragHandle}
    >
      <DragHandle />
    </div>
  );
};
