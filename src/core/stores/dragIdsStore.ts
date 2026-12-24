const DRAG_TYPE = "application/x-bibtex-studio-refs";

let draggedIds: string[] = [];

export function setDraggedIds(ids: string[]) {
  draggedIds = [...ids];
}

export function getDraggedIds(): string[] {
  return [...draggedIds];
}

export function clearDraggedIds() {
  draggedIds = [];
}

export function writeDraggedIds(dataTransfer: DataTransfer | null, ids: string[]) {
  setDraggedIds(ids);
  if (!dataTransfer) return;
  const payload = JSON.stringify(ids);
  dataTransfer.effectAllowed = "copyMove";
  dataTransfer.setData(DRAG_TYPE, payload);
  dataTransfer.setData("text/plain", payload);
}

export function readDraggedIds(dataTransfer: DataTransfer | null): string[] {
  const fromMemory = getDraggedIds();
  if (fromMemory.length > 0) return fromMemory;
  if (!dataTransfer) return [];

  const raw = dataTransfer.getData(DRAG_TYPE) || dataTransfer.getData("text/plain");
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
    }
  } catch {
    return raw
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
  }

  return [];
}
