import React, { useMemo } from "react";
import { Project } from "./ProjectCard";
import { useQuery } from "../../../core/local/client";
import { ProjectsQuery } from "../../../core/graphql/queries";
import type { QueryResult } from "./types";
import Spinner from "../../../components/spinner/Spinner";
import { CreateProjectButton } from "../create/createProject";
export const CardGrid: React.FC = () => {
  const [result] = useQuery<QueryResult>({
    query: ProjectsQuery,
    variables: {
      id: null,
    },
    context: useMemo(() => ({ additionalTypenames: ["Project", "List"] }), []),
  });

  const { data, fetching, error } = result;
  const projectData = data?.projects || [];

  if (fetching) {
    return (
      <div className="flex-1 grid place-center w-100">
        <Spinner size="md" />
      </div>
    );
  }

  if (fetching) {
    return (
      <div className="flex-1 grid place-center w-100">
        <Spinner size="md" />
      </div>
    );
  }

  if (error)
    return (
      <div className="grid place-center w-100">
        <div
          className="flex-1"
          style={{
            padding: 24,
            border: "1px solid var(--clr-error-background)",
          }}
        >
          {"Error loading projects:"} {error.message}
        </div>
      </div>
    );

  return (
    <>
      {!projectData ||
        (projectData.length === 0 && (
          <div className="flex-1 grid place-center w-100">
        <div
          className="grid place-center"
          style={{
            width: 380,
            padding: 16,
            border: "1px solid var(--clr-border)",
            borderRadius: "var(--br-md)",
          }}
        >
          <h2 className="welcome">{"Welcome to BibTeX Studio"}</h2>
          <p
            className="fs-14"
            style={{ textAlign: "center", marginBottom: 16 }}
          >
            {"Create a project in this workspace to get started."}
          </p>
          <CreateProjectButton label={"Let's create your first project!"} />
        </div>
      </div>
        ))}
      <ul
        id="scroll-container"
        aria-labelledby="projects"
        className="grid remove-list-styles"
        style={{
          width: "100%",
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
          gridTemplateRows: "auto",
          gap: 16,
          padding: "24px 24px 24px 24px",
        }}
      >
        {projectData.map((project) => (
          <Project
            key={project.id}
            id={project.id}
            name={project.name}
            permissions={project.permissions}
            entriesCount={project.entriesCount || 0}
            creator={project.creator.pk}
            created={project.created}
          />
        ))}
      </ul>
    </>
  );
};
