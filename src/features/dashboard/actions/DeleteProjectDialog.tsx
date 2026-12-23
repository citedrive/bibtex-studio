import { useMutation } from "../../../core/local/client";
import { DeleteProjectMutation } from "../../../core/graphql/mutations";
import AlertDialogComposition from "../../../components/dialog/AlertDialog";
import { Button, ListButton } from "../../../components/button/Button";
import {
  AlertDialogAction,
  AlertDialogCancel,
} from "@radix-ui/react-alert-dialog";
interface DeleteProjectDialogProps {
  id: string;
  open: boolean;
  projectTitle: string;
  onOpenChange: (open: boolean) => void;
}

export default function DeleteProjectDialog({
  id,
  onOpenChange,
  projectTitle,
}: DeleteProjectDialogProps) {
  const [, deleteMutation] = useMutation(DeleteProjectMutation);
  const handleDelete = async () => {
    try {
      const result = await deleteMutation(
        { id },
        { additionalTypenames: ["Project"] }
      );

      if (result.error) {
        window.alertToast("Oh no! " + result.error.message, "error");
      }

      window.alertToast(
        `Project "${projectTitle}" deleted successfully!`,
        "success"
      );
    } catch (error) {
      window.alertToast("An unexpected error occurred: " + error, "error");
    }

    onOpenChange(false);
  };

  return (
    <AlertDialogComposition
      onOpenChange={onOpenChange}
      triggerButton={
        <ListButton
          label={"Delete project"}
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
                d="M5.5 1C5.22386 1 5 1.22386 5 1.5C5 1.77614 5.22386 2 5.5 2H9.5C9.77614 2 10 1.77614 10 1.5C10 1.22386 9.77614 1 9.5 1H5.5ZM3 3.5C3 3.22386 3.22386 3 3.5 3H5H10H11.5C11.7761 3 12 3.22386 12 3.5C12 3.77614 11.7761 4 11.5 4H11V12C11 12.5523 10.5523 13 10 13H5C4.44772 13 4 12.5523 4 12V4L3.5 4C3.22386 4 3 3.77614 3 3.5ZM5 4H10V12H5V4Z"
                fill="currentColor"
                fill-rule="evenodd"
                clip-rule="evenodd"
              ></path>
            </svg>
          }
        />
      }
      title={"Delete project"}
      description={`Are you sure you want to delete "${projectTitle}" ? This action cannot be undone.`}
      children={
        <div
          className="flex justify-end gap-8"
          style={{ padding: "64px 0 0 0" }}
        >
          <AlertDialogCancel asChild>
            <Button
              onClick={() => onOpenChange(false)}
              label={"Cancel"}
              size="md"
            />
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button
              style={{
                backgroundColor: "var(--clr-error-background)",
                color: "white",
                border: "1px solid transparent",
              }}
              type="submit"
              label={"Delete project"}
              size="md"
              onClick={handleDelete}
            />
          </AlertDialogAction>
        </div>
      }
    />
  );
}
