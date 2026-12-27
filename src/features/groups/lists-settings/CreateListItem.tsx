import React, { useState } from "react";
import { createList } from "../../../core/local/store";
import { useParams } from "react-router-dom";
import { Input } from "../../../components/formField/Input";
interface CreateGroupProps {
  setCreateNewGroup: (arg: boolean) => void;
}

const CreateGroup: React.FC<CreateGroupProps> = ({ setCreateNewGroup }) => {
  const [name, setName] = useState<string>("");
  const { uuid } = useParams<{ uuid: string }>();

  const handleCreate = async (nameOverride?: string) => {
    const trimmedName = (nameOverride ?? name).trim();
    if (!trimmedName || !uuid) return;

    try {
      await createList(uuid, trimmedName);
      setName("");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      window.alertToast(`Failed to create list: ${errorMessage}`, "error");
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (!e.target.value.trim()) {
      setCreateNewGroup(false);
      return;
    }
    handleCreate(e.target.value);
    setCreateNewGroup(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return; 
    handleCreate();
    setCreateNewGroup(false);
  };

  return (
    <form onSubmit={handleSubmit}>
      <div
        style={{
          borderLeft: "1px solid var(--clr-border)",
          margin: "0 16px 0 32px",
        }}
      >
        <label htmlFor="create-new-group">
          <span className="visually-hidden">{"Create a new group"}</span>
          <Input
            id="create-new-group"
            value={name}
            name={name}
            type="text"
            placeholder={"New group"}
            size="sm"
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onBlur={handleBlur}
            style={{
              width: "100%",
              border: "none",
              borderRadius: 0,
              borderTopRightRadius: 16,
              borderBottomRightRadius: 16,
            }}
          />
        </label>
      </div>
    </form>
  );
};

export default CreateGroup;
