import { useState } from "react";
import { Button, IconButton } from "../../../components/button/Button";
import {
  BibTeXEditor,
  BibTeXFormEditor,
  BibTeXCommandButtons,
} from "../../bibtex-editor";
import type { AddEntryManuallyProps } from "../types";
import { ImportBibMutation } from "../../../core/graphql/mutations";
import { listStore } from "../../../core/stores/listStore";
import { useParams } from "react-router-dom";
import { useStore } from "@nanostores/react";
import { useMutation } from "../../../core/local/client";
import { utf8_to_b64 } from "../../../utils/utf8";
export default function AddEntryManually({ onClose }: AddEntryManuallyProps) {
  const [bibtexContent, setBibtexContent] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [editorMode, setEditorMode] = useState<"text" | "form">("text");
  const [, createReference] = useMutation(ImportBibMutation);
  const list = useStore(listStore);
  const { uuid } = useParams();

  const handleSave = async () => {
    if (!bibtexContent.trim()) return;

    try {
      setIsSaving(true);

      const result = await createReference(
        {
          project: uuid || "",
          listId: list.listId === "" ? "" : list.listId,
          bibtex: utf8_to_b64(bibtexContent),
        },
        {
          additionalTypenames: ["Reference", "Project", "Tag"],
        }
      );

      if (result.error) {
        // Convert error to string to prevent React rendering errors
        const errorMessage = result.error.message || String(result.error);
        window.alertToast(
          "Error saving BibTeX entry: " + errorMessage,
          "error"
        );
        return;
      }
      onClose();
    } catch (error) {
      // Convert error to string to prevent React rendering errors
      const errorMessage = error instanceof Error ? error.message : String(error);
      window.alertToast(
        "Error saving BibTeX entry: " + errorMessage,
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    if (bibtexContent.trim()) {
      if (window.confirm("Are you sure you want to close? Your changes will be lost.")) {
        onClose();
      }
    } else {
      onClose();
    }
  };

  const toggleMode = () => {
    setEditorMode((prev) => (prev === "text" ? "form" : "text"));
  };

  return (
    <>
      <header
        style={{
          margin: "24px 24px 0 24px",
          paddingBottom: "16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--clr-border)",
        }}
      >
        <h2 id="addManually" style={{ margin: 0, fontSize: "0.875rem" }}>
          {"Create BibTeX Entry"}
        </h2>
        <div style={{ display: "flex", gap: "4px" }}>
          <IconButton
            label={`Switch to ${
              editorMode === "text" ? "form" : "text"
            } editor`}
            size="md"
            onClick={toggleMode}
            icon={
              editorMode === "text" ? (
                // Form icon
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 15 15"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M6.5 1C6.22386 1 6 1.22386 6 1.5C6 1.77614 6.22386 2 6.5 2C7.12671 2 7.45718 2.20028 7.65563 2.47812C7.8781 2.78957 8 3.28837 8 4V11C8 11.7116 7.8781 12.2104 7.65563 12.5219C7.45718 12.7997 7.12671 13 6.5 13C6.22386 13 6 13.2239 6 13.5C6 13.7761 6.22386 14 6.5 14C7.37329 14 8.04282 13.7003 8.46937 13.1031C8.47976 13.0886 8.48997 13.0739 8.5 13.0591C8.51003 13.0739 8.52024 13.0886 8.53063 13.1031C8.95718 13.7003 9.62671 14 10.5 14C10.7761 14 11 13.7761 11 13.5C11 13.2239 10.7761 13 10.5 13C9.87329 13 9.54282 12.7997 9.34437 12.5219C9.1219 12.2104 9 11.7116 9 11V4C9 3.28837 9.1219 2.78957 9.34437 2.47812C9.54282 2.20028 9.87329 2 10.5 2C10.7761 2 11 1.77614 11 1.5C11 1.22386 10.7761 1 10.5 1C9.62671 1 8.95718 1.29972 8.53063 1.89688C8.52024 1.91143 8.51003 1.92611 8.5 1.9409C8.48997 1.92611 8.47976 1.91143 8.46937 1.89688C8.04282 1.29972 7.37329 1 6.5 1ZM14 5H11V4H14C14.5523 4 15 4.44772 15 5V10C15 10.5523 14.5523 11 14 11H11V10H14V5ZM6 4V5H1L1 10H6V11H1C0.447715 11 0 10.5523 0 10V5C0 4.44772 0.447715 4 1 4H6Z"
                    fill="currentColor"
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                  ></path>
                </svg>
              ) : (
                // Text icon
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 15 15"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M9.96424 2.68571C10.0668 2.42931 9.94209 2.13833 9.6857 2.03577C9.4293 1.93322 9.13832 2.05792 9.03576 2.31432L5.03576 12.3143C4.9332 12.5707 5.05791 12.8617 5.3143 12.9642C5.5707 13.0668 5.86168 12.9421 5.96424 12.6857L9.96424 2.68571ZM3.85355 5.14646C4.04882 5.34172 4.04882 5.6583 3.85355 5.85356L2.20711 7.50001L3.85355 9.14646C4.04882 9.34172 4.04882 9.6583 3.85355 9.85356C3.65829 10.0488 3.34171 10.0488 3.14645 9.85356L1.14645 7.85356C0.951184 7.6583 0.951184 7.34172 1.14645 7.14646L3.14645 5.14646C3.34171 4.9512 3.65829 4.9512 3.85355 5.14646ZM11.1464 5.14646C11.3417 4.9512 11.6583 4.9512 11.8536 5.14646L13.8536 7.14646C14.0488 7.34172 14.0488 7.6583 13.8536 7.85356L11.8536 9.85356C11.6583 10.0488 11.3417 10.0488 11.1464 9.85356C10.9512 9.6583 10.9512 9.34172 11.1464 9.14646L12.7929 7.50001L11.1464 5.85356C10.9512 5.6583 10.9512 5.34172 11.1464 5.14646Z"
                    fill="currentColor"
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                  ></path>
                </svg>
              )
            }
          />
        </div>
      </header>

      <div
        className="flex flex-col"
        style={{
          flex: 1,
          padding: "24px",
          minHeight: "400px",
          background: "var(--clr-background-dark)",
        }}
      >
        {editorMode === "text" ? (
          <BibTeXEditor
            gutters
            value={bibtexContent}
            onChange={setBibtexContent}
            placeholder={"Type @"}
            className="h-full"
          />
        ) : (
          <BibTeXFormEditor
            bibtexValue={bibtexContent}
            onChange={setBibtexContent}
          />
        )}
      </div>

      <div
        style={{
          margin: "24px",
          display: "flex",
          justifyContent: "space-between",
          gap: "8px",
        }}
      >
        <BibTeXCommandButtons
          value={bibtexContent}
          setValue={setBibtexContent}
        />
        <div className="flex gap-8">
          <Button
            size="md"
            label={"Close"}
            onClick={handleClose}
          />
          <Button
            size="md"
            primary
            label={"Save Entry"}
            onClick={handleSave}
            disabled={!bibtexContent.trim() || isSaving}
            loading={isSaving}
          />
        </div>
      </div>
    </>
  );
}
