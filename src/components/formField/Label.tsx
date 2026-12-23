import { CSSProperties } from "react";
import styles from "./formField.module.css";

export function Label({
  id,
  label,
  utilityClass,
  style
}: {
  id: string;
  label: string;
  utilityClass?: string;
  style?: CSSProperties;
}) {
  return (
    <label
      htmlFor={id}
      className={`${styles.Label} ${utilityClass}`}
      style={style}
    >
      {label}
    </label>
  );
}
