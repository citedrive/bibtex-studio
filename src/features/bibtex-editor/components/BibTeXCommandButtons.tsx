import React from "react";
import { Button } from "../../../components/button/Button";
import { formatBibTeX, escapeBibTeX, generateKeys } from "../utils/bibtexProcessing";
type BibTeXCommandButtonsProps = {
  value: string;
  setValue: (newValue: string) => void;
};

const BibTeXCommandButtons: React.FC<BibTeXCommandButtonsProps> = ({
  value,
  setValue,
}) => {
  const handleAction = (
    action: () => string,
    errorMessage: string
  ) => {
    try {
      const result = action();
      setValue(result);
    } catch (error) {
      window.alertToast (errorMessage + " " + error, "error");
    }
  };

  const onFormat = () =>
    handleAction(
      () => formatBibTeX(value),
      "Error while tidying BibTeX code:"
    );

  const onEscape = () =>
    handleAction(
      () => escapeBibTeX(value),
      "Error while escaping special characters:"
    );

  const onOverwrite = () =>
    handleAction(
      () => generateKeys(value),
      "Error while overwriting citation keys:"
    );

  return (
    <div className="flex gap-4">
      <Button label={"Format"} size="sm" onClick={onFormat} />
      <Button label={"Escape special characters"} size="sm" onClick={onEscape} />
      <Button label={"Overwrite Citekey"} size="sm" onClick={onOverwrite} />
    </div>
  );
};

export default BibTeXCommandButtons; 