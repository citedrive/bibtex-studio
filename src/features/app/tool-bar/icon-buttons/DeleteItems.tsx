import { useMutation } from "../../../../core/local/client";
import {
  DeleteRefMutation,
  RemoveReferenceFromListMutation,
} from "../../../../core/graphql/mutations";
import { useStore } from "@nanostores/react";
import {
  selectedStore,
  resetIds,
} from "../../../../core/stores/selectedIdsStore";
import { listStore } from "../../../../core/stores/listStore";
import { Button } from "../../../../components/button/Button";
import AlertDialogComposition from "../../../../components/dialog/AlertDialog";
import {
  AlertDialogAction,
  AlertDialogCancel,
} from "@radix-ui/react-alert-dialog";
interface DeleteItemsProps {
  disabled?: boolean;
}

const DeleteItems: React.FC<DeleteItemsProps> = ({ disabled }) => {
  const selectedState = useStore(selectedStore);
  const currentList = useStore(listStore);

  const [, removeFromProject] = useMutation(DeleteRefMutation);
  const [, removeFromList] = useMutation(RemoveReferenceFromListMutation);

  const handleDelete = async () => {
    const isListContext = currentList.listId !== "";

    const mutation = isListContext ? removeFromList : removeFromProject;
    const variables = isListContext
      ? { refIds: selectedState.ids, listId: currentList.listId }
      : { ids: selectedState.ids };

    const result = await mutation(variables, {
      additionalTypenames: ["Reference", "Project"],
    });

    if (result.error) {
      window.alertToast("Oh no..." + " " + result.error, "error");
    } else {
      window.alertToast(
        isListContext
          ? "Successfully removed selected references from list."
          : "Successfully removed selected references.",
        "success"
      );
    }

    resetIds();
  };

  return (
    <AlertDialogComposition
      triggerButton={
        <Button
          disabled={disabled}
          label={
            currentList.listId !== "" ? "Remove from list" : "Delete selection"
          }
          size="sm"
          withIcon
          icon={
            currentList.listId === "" ? (
              // delete icon
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="11"
                height="16"
                viewBox="0 0 11 16"
                fill="var(--clr-text-base)"
              >
                <g transform="translate(0 16)">
                  <path
                    d="M2.079-15.007a.493.493,0,0,1-.486-.5.493.493,0,0,1,.486-.5H9.152a.493.493,0,0,1,.486.5.493.493,0,0,1-.486.5Z"
                    fillRule="evenodd"
                  />
                  <path
                    d="M.728-12.37H.5a.5.5,0,0,1-.5-.5.5.5,0,0,1,.5-.5H10.687a.5.5,0,0,1,.5.5.5.5,0,0,1-.5.5h-.228V-1.5A1.5,1.5,0,0,1,8.959,0H2.228a1.5,1.5,0,0,1-1.5-1.5Zm8.731,0H1.728V-1.5a.5.5,0,0,0,.5.5H8.959a.5.5,0,0,0,.5-.5Z"
                    fillRule="evenodd"
                  />
                </g>
              </svg>
            ) : (
              // remove from list icon
              <svg
                width="15"
                height="15"
                viewBox="0 0 15 15"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
                  fill="currentColor"
                  fillRule="evenodd"
                  clipRule="evenodd"
                />
              </svg>
            )
          }
        />
      }
      title={
        currentList.listId !== ""
          ? "Remove selected items from list?"
          : "Delete selected items?"
      }
      description={
        currentList.listId !== ""
          ? "This action cannot be undone. Are you sure you want to remove the selected items from the list?"
          : "This action cannot be undone. Are you sure you want to delete the selected items?"
      }
      children={
        <div className="flex flex-col">
          <div
            className="flex justify-end gap-4"
            style={{ padding: "64px 0 0 0" }}
          >
            <AlertDialogCancel asChild>
              <Button label={"Cancel"} size="md" />
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                label={
                  currentList.listId !== ""
                    ? "Remove selected entries"
                    : "Delete selected entries"
                }
                size="md"
                onClick={handleDelete}
                style={{
                  backgroundColor: "var(--clr-error-background)",
                  color: "white",
                  border: "1px solid transparent",
                }}
              />
            </AlertDialogAction>
          </div>
        </div>
      }
    />
  );
};

export default DeleteItems;
