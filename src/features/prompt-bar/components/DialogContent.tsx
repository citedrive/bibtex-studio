import { createPortal } from "react-dom";
import Dialog from "./Dialog";
import AddEntryManually from "../actions/AddEntryManually";
import ExportProject from "../actions/ExportProject";
import ImportBibFile from "../actions/ImportBibFile";
import type { PromptBarMode } from "../types";

interface DialogContentProps {
  open: boolean;
  mode: PromptBarMode | "import";
  onClose: () => void;
}

export default function DialogContent({ open, mode, onClose }: DialogContentProps) {
  const dialogRoot = document.getElementById("dialog-root");

  if (!open || !dialogRoot) return null;

  const renderContent = () => {
    switch (mode) {
      case "editor":
        return (
          <Dialog open={open} labelledby="" describedby="">
            <AddEntryManually onClose={onClose} />
          </Dialog>
        );
      case "import":
        return (
          <Dialog open={open} labelledby="" describedby="">
            <ImportBibFile onClose={onClose} />
          </Dialog>
        );
      case "export":
        return (
          <Dialog open={open} labelledby="" describedby="">
            <ExportProject />
          </Dialog>
        );
      default:
        return null;
    }
  };

  return createPortal(renderContent(), dialogRoot);
}
