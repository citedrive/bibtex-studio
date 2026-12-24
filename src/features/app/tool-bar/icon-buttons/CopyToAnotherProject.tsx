import { useMemo, useState } from "react";
import { useQuery, useMutation } from "../../../../core/local/client";
import { CopyToProjectMutation } from "../../../../core/graphql/mutations";
import { ProjectsQuery } from "../../../../core/graphql/queries";
import { useStore } from "@nanostores/react";
import {
  selectedStore,
  resetIds,
} from "../../../../core/stores/selectedIdsStore";
import { Button } from "../../../../components/button/Button";
import DialogComposition from "../../../../components/dialog/Dialog";
import CopyIcon from "../../../../assets/icons/CopyIcon";
const CopyToAnotherProject = ({ disabled }: { disabled?: boolean }) => {
  const selectedState = useStore(selectedStore);
  const [{ data, fetching, error }] = useQuery({
    query: ProjectsQuery,
    context: useMemo(() => ({ additionalTypenames: ["Project", "List"] }), []),
  });
  const [, copyToProjectMutation] = useMutation(CopyToProjectMutation);

  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [, setSelectedProjectName] = useState("");

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    const selected = data?.projects?.find(
      (p: { id: string }) => p.id === selectedId
    );
    setSelectedProjectId(selectedId);
    setSelectedProjectName(selected?.name || "");
  };

  const handleCopy = () => {
    if (!selectedProjectId) return;

    copyToProjectMutation({
      projectId: selectedProjectId,
      refIds: selectedState.ids,
    }, {
        additionalTypenames: ["Reference", "Project"],  
    }).then((result) => {
      if (!result.error) {
        resetIds();
        setSelectedProjectId("");
        setSelectedProjectName("");
        window.alertToast("Entries copied to project", "success");
      }
      else{
        window.alertToast("Error copying entries to project", "error");
      }
    });
  };

  return (
    <DialogComposition
      triggerButton={
        <Button
          disabled={disabled}
          label={"Copy"}
          size="sm"
          withIcon
          icon={
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="12"
              height="16"
              viewBox="0 0 12 16"
              fill="var(--clr-text-base)"
            >
              <g transform="translate(0 16)">
                <path
                  d="M7.5-16a1.229,1.229,0,0,1,.9.408l3.464,3.76A.494.494,0,0,1,12-11.5V-1.412A1.353,1.353,0,0,1,10.714,0H1.286A1.353,1.353,0,0,1,0-1.412V-14.586A1.353,1.353,0,0,1,1.285-16Zm0,.941-6.219,0a.451.451,0,0,0-.428.471V-1.412a.451.451,0,0,0,.429.471h9.429a.451.451,0,0,0,.429-.471V-11.3L7.806-14.923A.41.41,0,0,0,7.5-15.059Z"
                  fillRule="evenodd"
                />
                <path
                  d="M7.034-9.481V-10.75a.25.25,0,0,1,.157-.232.25.25,0,0,1,.274.06l2.371,2.5a.25.25,0,0,1,0,.344L7.47-5.576a.25.25,0,0,1-.275.06.25.25,0,0,1-.157-.234l.009-1.334A10.506,10.506,0,0,0,2.392-5.421a.249.249,0,0,1-.267.011A.249.249,0,0,1,2-5.648C2.256-6.9,3.4-8.986,7.034-9.481Z"
                  fillRule="evenodd"
                />
              </g>
            </svg>
          }
        ></Button>
      }
      title={"Copy selected to entries to chosen project"}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "1rem",
          padding: 16,
        }}
      >
        {fetching ? (
          <p>{"Loading projects..."}</p>
        ) : error ? (
          <p>{`Error loading projects: ${error.message}`}</p>
        ) : (
          <>
            <select
              value={selectedProjectId}
              onChange={handleSelectChange}
              style={{
                padding: "0.5rem",
                borderRadius: "4px",
                border: "1px solid var(--clr-border)",
                backgroundColor: "var(--clr-background-light)",
                color: "var(--clr-text-base)",
                fontSize: "1rem",
              }}
            >
              <option value="" disabled>
                {"Select a project"}
              </option>
              {data?.projects?.map(
                ({ id, name }: { id: string; name: string }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                )
              )}
            </select>
            <Button
              primary
              label={"Copy"}
              withIcon
              icon={<CopyIcon />}
              size="lg"
              onClick={handleCopy}
              disabled={!selectedProjectId}
            />
          </>
        )}
      </div>
    </DialogComposition>
  );
};

export default CopyToAnotherProject;
