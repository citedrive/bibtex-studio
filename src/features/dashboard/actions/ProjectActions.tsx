import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

import RenameProjectDialog from "./RenameProjectDialog";
import DeleteProjectDialog from "./DeleteProjectDialog";
import CopyProjectDialog from "./CopyProjectDialog";
import { IconButton } from "../../../components/button/Button";
import Dropdown from "../../../components/dropdown/Dropdown";
type ProjectActionsProps = { id: string; name: string };

export default function ProjectActions({ id, name }: ProjectActionsProps) {
  const [openRename, setOpenRename] = useState(false);
  const [openCopy, setOpenCopy] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  return (
    <>
      <Dropdown
        label={"Project Actions"}
        alignment="center"
        trigger={
          <IconButton
            onClick={(e) => e.stopPropagation()}
            label={"Project controls"}
            size="sm"
            style={{ borderRadius: "50%" }}
            icon={
              <svg
                width="15"
                height="15"
                viewBox="0 0 15 15"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M8.625 2.5C8.625 3.12132 8.12132 3.625 7.5 3.625C6.87868 3.625 6.375 3.12132 6.375 2.5C6.375 1.87868 6.87868 1.375 7.5 1.375C8.12132 1.375 8.625 1.87868 8.625 2.5ZM8.625 7.5C8.625 8.12132 8.12132 8.625 7.5 8.625C6.87868 8.625 6.375 8.12132 6.375 7.5C6.375 6.87868 6.87868 6.375 7.5 6.375C8.12132 6.375 8.625 6.87868 8.625 7.5ZM7.5 13.625C8.12132 13.625 8.625 13.1213 8.625 12.5C8.625 11.8787 8.12132 11.375 7.5 11.375C6.87868 11.375 6.375 11.8787 6.375 12.5C6.375 13.1213 6.87868 13.625 7.5 13.625Z"
                  fill="currentColor"
                  fillRule="evenodd"
                  clipRule="evenodd"
                />
              </svg>
            }
          ></IconButton>
        }
      >
        <DropdownMenu.Item asChild>
          <RenameProjectDialog
            id={id}
            oldName={name}
            open={openRename}
            onOpenChange={setOpenRename}
          />
        </DropdownMenu.Item>
        <DropdownMenu.Item asChild>
          <CopyProjectDialog
            id={id}
            oldName={name}
            open={openCopy}
            onOpenChange={setOpenCopy}
          />
        </DropdownMenu.Item>
        <DropdownMenu.Item asChild>
          <DeleteProjectDialog
            id={id}
            projectTitle={name}
            open={openDelete}
            onOpenChange={setOpenDelete}
          />
        </DropdownMenu.Item>
      </Dropdown>
    </>
  );
}
