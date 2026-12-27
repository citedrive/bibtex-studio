import { useState } from "react";
import { selectedStore } from "../../../../core/stores/selectedIdsStore";
import { useStore } from "@nanostores/react";
import { Button, IconButton } from "../../../../components/button/Button";
import DialogComposition from "../../../../components/dialog/Dialog";
import { Input } from "../../../../components/formField/Input";
import { Label } from "../../../../components/formField/Label";
import CopyIcon from "../../../../assets/icons/CopyIcon";
import SuccessIcon from "../../../../assets/icons/SuccessIcon";
interface CiteItemsProps {
  disabled?: boolean;
}

interface CiteItemProps {
  id: string;
  label: string;
  value: string;
  isCopied: boolean;
  onCopy: (id: string, value: string) => void;
}

const CiteItem = ({ id, label, value, isCopied, onCopy }: CiteItemProps) => {
  return (
    <div>
      <Label id={id} label={label} />
      <div className="flex gap-4">
        <Input id={id} type="text" value={value} size="md" readOnly />
        <IconButton
          label={`Copy ${label}`}
          size="lg"
          icon={isCopied ? <SuccessIcon /> : <CopyIcon />}
          onClick={() => onCopy(id, value)}
        >
          {"Copy"}
        </IconButton>
      </div>
    </div>
  );
};

const CiteItems = ({ disabled }: CiteItemsProps) => {
  const selectedState = useStore(selectedStore);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyToClipboard = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
    } catch (err) {
      window.alertToast(`Failed to copy citation: ${err}`, "error");
    }
  };

  // Ensure citation strings are always valid strings (never Error objects or other invalid types)
  const bibtexCitation = typeof selectedState.bibtexCite === 'string' ? selectedState.bibtexCite : '';
  const biblatexCitation = typeof selectedState.biblatextexCite === 'string' ? selectedState.biblatextexCite : '';
  const pandocCitation = typeof selectedState.pandocCite === 'string' ? selectedState.pandocCite : '';

  return (
    <DialogComposition
      width="400px"
      onOpenChange={(isOpen: boolean) => {
        if (!isOpen) setCopiedId(null); 
      }}
      onOpenAutoFocus={(e) => e.preventDefault()}
      triggerButton={
        <Button
          disabled={disabled}
          label={"Cite"}
          size="sm"
          withIcon
          icon={
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="12"
              height="10"
              viewBox="0 0 12 10"
              fill="var(--clr-text-base)"
            >
              <g transform="translate(0 10)">
                <path
                  d="M8.1-9.228a2.824,2.824,0,0,1,2.132.114c1.5.77,2.148,2.755,1.544,4.859A5.774,5.774,0,0,1,10.021-1.47,5.645,5.645,0,0,1,6.966,0a.415.415,0,0,1-.421-.409.418.418,0,0,1,.421-.409,3.756,3.756,0,0,0,2.187-1,4.763,4.763,0,0,0,1.328-1.543c.5-.969.513-2.335-.289-2.7A1.967,1.967,0,0,1,8.7-5.39,1.987,1.987,0,0,1,6.655-7.4,1.959,1.959,0,0,1,8.1-9.228Zm-6.545,0a2.825,2.825,0,0,1,2.132.114c1.5.77,2.147,2.755,1.544,4.859A5.774,5.774,0,0,1,3.476-1.47,5.644,5.644,0,0,1,.421,0,.415.415,0,0,1,0-.409.418.418,0,0,1,.421-.818a3.756,3.756,0,0,0,2.187-1A4.762,4.762,0,0,0,3.936-3.358c.5-.969.513-2.335-.289-2.7a1.967,1.967,0,0,1-1.49.666A1.988,1.988,0,0,1,.11-7.4,1.959,1.959,0,0,1,1.555-9.228Z"
                  fillRule="evenodd"
                />
              </g>
            </svg>
          }
        />
      }
      title={"Cite selected items"}
      children={
        <div className="flex flex-col gap-24" style={{ padding: 16 }}>
          <CiteItem
            id="bibtex-citation"
            label={"BibTeX Citation"}
            value={bibtexCitation}
            isCopied={copiedId === "bibtex-citation"}
            onCopy={copyToClipboard}
          />
          <CiteItem
            id="biblatex-citation"
            label={"BibLaTeX Citation"}
            value={biblatexCitation}
            isCopied={copiedId === "biblatex-citation"}
            onCopy={copyToClipboard}
          />
          <CiteItem
            id="markdown-pandoc-citation"
            label={"Markdown/Pandoc Citation"}
            value={pandocCitation}
            isCopied={copiedId === "markdown-pandoc-citation"}
            onCopy={copyToClipboard}
          />
        </div>
      }
    />
  );
};

export default CiteItems;
