import { useEffect, useRef } from "react";
import styles from "./styles.module.css";

type CheckboxProps = {
  id: string;
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  label?: string;
  labelVisible?: boolean;
  button?: boolean;
  touchArea?: boolean;
  style?: React.CSSProperties;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClick?: (event: React.MouseEvent) => void;
};

export default function Checkbox({
  id,
  checked,
  indeterminate = false,
  disabled = false,
  label,
  labelVisible = true,
  button = false,
  touchArea = false,
  style,
  onChange,
  onClick,
}: CheckboxProps) {
  const checkboxRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (checkboxRef.current) {
      checkboxRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <label
      htmlFor={id}
      className={`${styles.CustomCheckbox} ${
        button ? styles.CheckButton : ""
      } ${disabled ? styles.Disabled : ""}`}
      style={{
        padding: touchArea ? "8px" : undefined,
        ...style,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
    >
      <input
        id={id}
        ref={checkboxRef}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
      />
      {labelVisible && label && (
        <span style={{ userSelect: "none" }}>{label}</span>
      )}
    </label>
  );
}
