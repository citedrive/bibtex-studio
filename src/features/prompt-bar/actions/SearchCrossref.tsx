import { useState } from "react";
import { useParams } from "react-router-dom";
import { useStore } from "@nanostores/react";
import { Button } from "../../../components/button/Button";
import { Input } from "../../../components/formField/Input";
import { Label } from "../../../components/formField/Label";
import { importBibtex } from "../../../core/local/store";
import { listStore } from "../../../core/stores/listStore";
import { searchCrossref, type CrossrefResult } from "../services/crossref";

export default function SearchCrossref({ onClose }: { onClose: () => void }) {
  const { uuid } = useParams();
  const list = useStore(listStore);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CrossrefResult[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [importing, setImporting] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const next = await searchCrossref(query);
      setResults(next);
      setSelected([]);
      setSearched(true);
    } catch (error) {
      window.alertToast(error instanceof Error ? error.message : String(error), "error");
    } finally {
      setSearching(false);
    }
  };

  const toggle = (id: string) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const handleImport = async () => {
    if (!uuid || selected.length === 0) return;
    setImporting(true);
    try {
      const bibtex = results
        .filter((result) => selected.includes(result.id))
        .map((result) => result.bibtex)
        .join("\n\n");
      await importBibtex(uuid, bibtex, list.listId || null);
      window.alertToast("Crossref references imported", "success");
      onClose();
    } catch (error) {
      window.alertToast(error instanceof Error ? error.message : String(error), "error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex flex-col" style={{ height: "100%" }}>
      <header
        style={{
          margin: "24px 24px 0 24px",
          paddingBottom: "16px",
          borderBottom: "1px solid var(--clr-border)",
        }}
      >
        <h2 className="fs-14 fw-600" style={{ margin: 0 }}>
          {"Search Crossref"}
        </h2>
      </header>

      <form onSubmit={handleSearch} className="flex items-end gap-8" style={{ padding: 24 }}>
        <div style={{ flex: 1 }}>
          <Label id="crossref-query" label={"Title, author, or DOI"} />
          <Input
            id="crossref-query"
            name="crossref-query"
            type="text"
            size="md"
            autoFocus
            autoComplete="off"
            placeholder={"The TeXbook, Knuth, or 10.1000/xyz"}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Button
          primary
          type="submit"
          size="md"
          label={"Search"}
          loading={searching}
          disabled={!query.trim() || searching}
        />
      </form>

      <div style={{ flex: 1, overflow: "auto", padding: "0 24px 24px" }}>
        {searched && results.length === 0 ? (
          <p className="fs-14" style={{ color: "var(--clr-text-muted)" }}>
            {"No Crossref records matched that search."}
          </p>
        ) : (
          <ul className="remove-list-styles flex flex-col gap-8">
            {results.map((result) => (
              <li key={result.id}>
                <label
                  className="flex gap-12"
                  style={{
                    padding: 12,
                    border: "1px solid var(--clr-border)",
                    borderRadius: "var(--br-md)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(result.id)}
                    onChange={() => toggle(result.id)}
                  />
                  <span>
                    <span className="fs-14 fw-600" style={{ display: "block" }}>
                      {result.title}
                    </span>
                    <span className="fs-12" style={{ color: "var(--clr-text-muted)" }}>
                      {[result.author, result.year, result.container || result.publisher, result.doi]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex justify-end gap-8" style={{ margin: 24 }}>
        <Button size="md" label={"Close"} onClick={onClose} />
        <Button
          primary
          size="md"
          label={"Import selected"}
          loading={importing}
          disabled={selected.length === 0 || importing}
          onClick={() => void handleImport()}
        />
      </div>
    </div>
  );
}
