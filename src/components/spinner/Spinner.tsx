import { CSSProperties } from "react";
import styles from "./spinner.module.css";

export default function Spinner({
  size,
  style,
}: {
  size: "sm" | "md";
  style?: CSSProperties;
}) {
  return (
    <span
      className={`${styles.Spinner} ${styles[`--${size}`]} `}
      style={style}
    ></span>
  );
}
