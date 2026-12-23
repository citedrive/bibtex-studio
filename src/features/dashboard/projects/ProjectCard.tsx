import React from "react";
import styles from "./projectCard.module.css";
import { ProjectProps } from "./types";
import ProjectSettings from "../actions/ProjectActions";
import { Link } from "react-router-dom";

export const Project: React.FC<ProjectProps> = ({
  id,
  name,
  created,
  entriesCount,
}) => {
  return (
    <li key={id} className={styles.Project}>
      <Link
        to={`/${id}/${name}`}
        className="flex flex-col remove-link-styles"
        style={{ height: 400 }}
      >
        <div
          className="flex items-center justify-between"
          style={{
            padding: "8px 8px 8px 8px",
          }}
        >
          <div className="flex items-center gap-2">
            <span className="fs-12">{"Local"}</span>
          </div>
        </div>

        <div
          className="flex-1"
          style={{
            padding: 16,
          }}
        >
          <div className="fw-400">{name}</div>
        </div>
        <div
          className="flex align-center justify-between"
          style={{
            padding: "8px 16px",
          }}
        >
          <span className="fs-12">
            {new Date(created.slice(0, 10))
              .toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })
              .replace(",", "")}
          </span>
        <span className="fs-12">{entriesCount} entries</span>
        </div>
      </Link>

      <div
        style={{
          position: "absolute",
          top: 8,
          right: 8,
          zIndex: "var(--z-index-base)",
        }}
      >
        <ProjectSettings id={id} name={name} />
      </div>
    </li>
  );
};
