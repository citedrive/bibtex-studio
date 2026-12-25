import React from "react";
import { Button } from "../../../components/button/Button";
import { formatBibTeX, escapeBibTeX, generateKeys } from "../utils/bibtexProcessing";
import type { BibTeXCommandButtonsProps } from "../types";

const BibTeXCommandButtons: React.FC<BibTeXCommandButtonsProps> = ({
  value,
  setValue,
  getCurrentValue,
}) => {
  const currentValue = () => getCurrentValue?.() ?? value;

  const handleAction = (
    action: (entry: string) => string,
    errorMessage: string
  ) => {
    try {
      const result = action(currentValue());
      setValue(result);
    } catch (error) {
      window.alertToast (errorMessage + " " + error, "error");
    }
  };

  const onFormat = () =>
    handleAction(
      formatBibTeX,
      "Error while tidying BibTeX code:"
    );

  const onEscape = () =>
    handleAction(
      escapeBibTeX,
      "Error while escaping special characters:"
    );

  const onOverwrite = () =>
    handleAction(
      generateKeys,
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