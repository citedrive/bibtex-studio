import { createPortal } from "react-dom";
import Dialog from "./Dialog";
import AddEntryManually from "../actions/AddEntryManually";
import ExportProject from "../actions/ExportProject";
import ImportBibFile from "../actions/ImportBibFile";
import SearchCrossref from "../actions/SearchCrossref";

export type AddReferenceMode = "manual" | "crossref" | "import" | "export";

interface DialogContentProps {
  open: boolean;
  mode: AddReferenceMode;
  onClose: () => void;
}

export default function DialogContent({ open, mode, onClose }: DialogContentProps) {
  const dialogRoot = document.getElementById("dialog-root");

  if (!open || !dialogRoot) return null;

  const renderContent = () => {
    switch (mode) {
      case "manual":
        return (
          <Dialog open={open} labelledby="addManually" describedby="">
            <AddEntryManually onClose={onClose} />
          </Dialog>
        );
      case "crossref":
        return (
          <Dialog open={open} labelledby="" describedby="">
            <SearchCrossref onClose={onClose} />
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
            <ExportProject onClose={onClose} />
          </Dialog>
        );
      default:
        return null;
    }
  };

  return createPortal(renderContent(), dialogRoot);
}
