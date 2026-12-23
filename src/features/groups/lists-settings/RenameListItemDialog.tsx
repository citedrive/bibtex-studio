import { useState } from "react";
import { useMutation } from "../../../core/local/client";
import { RenameListMutation } from "../../../core/graphql/mutations";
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
  const [, renameMutation] = useMutation(RenameListMutation);
  const [newName, setNewName] = useState(oldName);

  const handleRename = async (nameOverride?: string) => {
    const trimmedName = (nameOverride ?? newName).trim();
    if (!trimmedName || trimmedName === oldName) return;

    const result = await renameMutation(
      { id, name: trimmedName },
      { additionalTypenames: ["Project"] }
    );

    if (result.error) {
      // Convert error to string to prevent React rendering errors
      const errorMessage = result.error.message || String(result.error);
      window.alertToast(`Failed to rename: ${errorMessage}`, "error");
    } else {
      window.alertToast("Renamed successfully:", "success");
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
