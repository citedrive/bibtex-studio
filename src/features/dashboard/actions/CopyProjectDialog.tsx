import { useEffect, useRef, useState } from "react";
import { useMutation } from "../../../core/local/client";
import { CloneProjectMutation } from "../../../core/graphql/mutations";
import Dialog from "../../../components/dialog/Dialog";
import { Button, ListButton } from "../../../components/button/Button";
import { Label } from "../../../components/formField/Label";
import { Input } from "../../../components/formField/Input";
import { DialogClose } from "@radix-ui/react-dialog";
interface CopyProjectDialogProps {
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  oldName: string;
}

export default function CopyProjectDialog({
  id,
  open,
  oldName,
  onOpenChange,
}: CopyProjectDialogProps) {
  const [, cloneMutation] = useMutation(CloneProjectMutation);
  const [newName, setNewName] = useState(oldName + " (copy)");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  const handleCopy = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newName.trim()) return;

    try {
      const result = await cloneMutation(
        { id, name: newName },
        { additionalTypenames: ["Project"] }
      );

      if (result.error) {
        window.alertToast(result.error.message, "error");
        return;
      }

      window.alertToast("Project copied successfully!", "success");
      onOpenChange(false);
    } catch (error) {
      window.alertToast(
        "Something went wrong while copying the project:" + error,
        "error"
      );
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      triggerButton={
        <ListButton
          label={"Copy project"}
          size="sm"
          style={{ fontWeight: 500 }}
          icon={
            <svg
              width="15"
              height="15"
              viewBox="0 0 15 15"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M1 9.50006C1 10.3285 1.67157 11.0001 2.5 11.0001H4L4 10.0001H2.5C2.22386 10.0001 2 9.7762 2 9.50006L2 2.50006C2 2.22392 2.22386 2.00006 2.5 2.00006L9.5 2.00006C9.77614 2.00006 10 2.22392 10 2.50006V4.00002H5.5C4.67158 4.00002 4 4.67159 4 5.50002V12.5C4 13.3284 4.67158 14 5.5 14H12.5C13.3284 14 14 13.3284 14 12.5V5.50002C14 4.67159 13.3284 4.00002 12.5 4.00002H11V2.50006C11 1.67163 10.3284 1.00006 9.5 1.00006H2.5C1.67157 1.00006 1 1.67163 1 2.50006V9.50006ZM5 5.50002C5 5.22388 5.22386 5.00002 5.5 5.00002H12.5C12.7761 5.00002 13 5.22388 13 5.50002V12.5C13 12.7762 12.7761 13 12.5 13H5.5C5.22386 13 5 12.7762 5 12.5V5.50002Z"
                fill="currentColor"
                fill-rule="evenodd"
                clip-rule="evenodd"
              ></path>
            </svg>
          }
        />
      }
      title={"Copy project"}
      description={"Enter a name for the copied project"}
      children={
        <div style={{ padding: 16 }}>
          <form onSubmit={handleCopy}>
            <div style={{ marginBottom: "48px" }}>
              <Label id="copy-project" label={"New title for copied project"} />
              <Input
                ref={inputRef}
                id="rename-project"
                name="Rename project"
                type="text"
                size="md"
                placeholder={"New project name"}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <div
              className="flex justify-end gap-8"
              style={{ padding: "16px 0 0 0" }}
            >
              <DialogClose asChild>
                <Button label={"Cancel"} size="md" />
              </DialogClose>
              <Button
                primary
                type="submit"
                label={"Copy project"}
                size="md"
                disabled={!newName.trim()}
              />
            </div>
          </form>
        </div>
      }
    />
  );
}
