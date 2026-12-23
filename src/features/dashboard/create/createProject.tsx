import { useState } from "react";
import { useMutation } from "../../../core/local/client";
import { NewProjectMutation } from "../../../core/graphql/mutations";
import { projectStore } from "../../../core/stores/projectStore";
import Dialog from "../../../components/dialog/Dialog";
import { Button } from "../../../components/button/Button";
import { Label } from "../../../components/formField/Label";
import { Input } from "../../../components/formField/Input";
import { DialogClose } from "@radix-ui/react-dialog";
import { useNavigate } from "react-router-dom";

export function CreateProjectButton({ label }: { label: string }) {
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [, createProject] = useMutation(NewProjectMutation);
  const navigate = useNavigate();
  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim()) return;

    setLoading(true);
    const result = await createProject({
      name: title.trim(),
      projectType: "2",
    });
    setLoading(false);

    const { error, data } = result;

    if (error) {
      window.alertToast("Oh no! " + error.message, "error");
      return;
    }

    const newProject = (data as { createProject?: { id: string; name: string } } | undefined)?.createProject;
    if (newProject) {
      projectStore.set({
        projectId: newProject.id,
        projectName: newProject.name,
      });
      navigate(`/${newProject.id}/${newProject.name}`);
    }
  };

  const Form = (
    <div style={{ padding: 16 }}>
      <form onSubmit={handleCreate}>
        <div style={{ marginBottom: "48px" }}>
          <Label id="project-title" label={"Project Title"} />
          <Input
            id="project-title"
            name="project-title"
            placeholder={"My project"}
            type="text"
            size="md"
            autoFocus
            autoComplete="off"
            onChange={(e) => setTitle(e.target.value)}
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
            label={"New project"}
            loading={loading}
            size="md"
            disabled={(title.length > 0 ? false : true) || loading}
          />
        </div>
      </form>
    </div>
  );

  return (
    <Dialog
      triggerButton={
        <Button primary size="lg" label={label} hashpopup="dialog" />
      }
      title={"New project"}
      description={"Choose a parent folder. The project is stored as a local folder with JSON and BibTeX."}
      children={Form}
      onOpenChange={() => setTitle("")}
    />
  );
}
