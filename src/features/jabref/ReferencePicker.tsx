import { useMemo, useState } from "react";

import { Button } from "../../components/button/Button";
import Dialog from "../../components/dialog/Dialog";
import { Input } from "../../components/formField/Input";
import { Label } from "../../components/formField/Label";
import { referenceFields } from "./bibtexExport";

import styles from "./styles.module.css";

export type PickerReference = {
  id: string;
  citationKey: string;
  entryType: string;
  json: unknown;
};

type ReferencePickerProps = {
  projectName: string;
  references: PickerReference[];
  initialIds: string[];
  onCancel: () => void;
  onConfirm: (ids: string[]) => void;
};

export default function ReferencePicker({
  projectName,
  references,
  initialIds,
  onCancel,
  onConfirm,
}: ReferencePickerProps) {
  const [query, setQuery] = useState("");
  const [draftIds, setDraftIds] = useState<string[]>(initialIds);
  const selected = useMemo(() => new Set(draftIds), [draftIds]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return references;
    }
    return references.filter((reference) => {
      const fields = referenceFields(reference);
      return [fields.title, fields.author, fields.year, fields.citationKey, reference.entryType]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [query, references]);

  const visibleIds = visible.map((reference) => reference.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));

  const toggle = (id: string) => {
    setDraftIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const toggleVisible = () => {
    setDraftIds((current) => {
      if (allVisibleSelected) {
        const hide = new Set(visibleIds);
        return current.filter((id) => !hide.has(id));
      }
      return [...new Set([...current, ...visibleIds])];
    });
  };

  return (
    <Dialog
      open
      title="Choose references"
      description={projectName}
      width="min(960px, calc(100vw - 32px))"
      onOpenChange={(open) => {
        if (!open) {
          onCancel();
        }
      }}
    >
      <div className={styles.picker}>
        <div className={styles.pickerToolbar}>
          <div className={styles.pickerSearch}>
            <Label id="jabref-reference-search" label="Search" />
            <Input
              id="jabref-reference-search"
              name="reference-search"
              type="text"
              size="md"
              autoFocus
              autoComplete="off"
              spellCheck={false}
              placeholder="Title, author, year, or citation key"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <Button
            size="sm"
            label={allVisibleSelected ? "Clear shown" : "Select shown"}
            disabled={visibleIds.length === 0}
            onClick={toggleVisible}
          />
          <Button
            size="sm"
            label="Select all"
            disabled={references.length === 0 || draftIds.length === references.length}
            onClick={() => setDraftIds(references.map((reference) => reference.id))}
          />
        </div>
        <p className={styles.hint}>
          {draftIds.length} of {references.length} selected
          {query.trim() ? ` · ${visible.length} shown` : ""}
        </p>
        <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Reference list">
          <table className={styles.table}>
            <caption className={styles.caption}>References in {projectName}</caption>
            <thead>
              <tr>
                <th scope="col" className={styles.checkCol}>
                  <input
                    type="checkbox"
                    aria-label={allVisibleSelected ? "Clear shown references" : "Select shown references"}
                    checked={allVisibleSelected}
                    disabled={visibleIds.length === 0}
                    onChange={toggleVisible}
                  />
                </th>
                <th scope="col">Title</th>
                <th scope="col">Author</th>
                <th scope="col">Year</th>
                <th scope="col">Citation key</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((reference) => {
                const fields = referenceFields(reference);
                const checked = selected.has(reference.id);
                return (
                  <tr key={reference.id} className={checked ? styles.selectedRow : undefined}>
                    <td className={styles.checkCol}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${fields.title}`}
                        checked={checked}
                        onChange={() => toggle(reference.id)}
                      />
                    </td>
                    <td>{fields.title}</td>
                    <td>{fields.author || "—"}</td>
                    <td>{fields.year || "—"}</td>
                    <td>{fields.citationKey || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visible.length === 0 && <p className={styles.empty}>No references match this search.</p>}
        </div>
        <div className={styles.pickerActions}>
          <Button size="md" label="Cancel" onClick={onCancel} />
          <Button
            primary
            size="md"
            label={
              draftIds.length === 1 ? "Use 1 reference" : `Use ${draftIds.length} references`
            }
            onClick={() => onConfirm(draftIds)}
          />
        </div>
      </div>
    </Dialog>
  );
}
