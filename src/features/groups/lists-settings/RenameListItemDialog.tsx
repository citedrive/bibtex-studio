import { useState } from "react";
import { renameList } from "../../../core/local/store";
import { Label } from "../../../components/formField/Label";
import { Input } from "../../../components/formField/Input";
interface RenameProjectDialogProps {
  id: string;
  oldName: string;
  setIsRenaming: (arg: boolean) => void;
}

export default function RenameGroup({
  id,
  oldName,
  setIsRenaming,
}: RenameProjectDialogProps) {
  const [newName, setNewName] = useState(oldName);

  const handleRename = async (nameOverride?: string) => {
    const trimmedName = (nameOverride ?? newName).trim();
    if (!trimmedName || trimmedName === oldName) return;

    try {
      await renameList(id, trimmedName);
      window.alertToast("Renamed successfully:", "success");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      window.alertToast(`Failed to rename: ${errorMessage}`, "error");
    }
    setIsRenaming(false);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const value = e.target.value.trim();
    if (value === oldName) {
      setIsRenaming(false);
      return;
    }
    handleRename(value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleRename();
  };

  return (
    <form onSubmit={handleSubmit}>
      <Label
        id={id}
        label={`Rename ${oldName}`}
        utilityClass="visually-hidden"
      />
      <Input
        id={id}
        name=""
        type="text"
        size="sm"
        autoFocus
        value={newName}
        onChange={(e) => setNewName(e.target.value)}
        onBlur={handleBlur}
        style={{
          border: "none",
          borderRadius: 0,
          borderTopRightRadius: 16,
          borderBottomRightRadius: 16,
        }}
      />
    </form>
  );
}
