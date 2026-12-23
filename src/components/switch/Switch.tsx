import styles from "./switch.module.css";
import { motion } from "motion/react";

export default function Switch({
  name,
  checked,
  onClick,
}: {
  name: string;
  checked: boolean;
  onClick: () => void;
}) {
  return (
    <button
      id={name}
      className={styles.Switch}
      style={{
        justifyContent: "flex-" + (checked ? "end" : "start"),
        backgroundColor: checked
          ? "var(--clr-switch-background-checked)"
          : "var(--clr-switch-background)",
      }}
      role="Switch"
      aria-checked={checked}
      onClick={onClick}
    >
      <span className="visually-hidden">{checked ? "On" : "Off"}</span>
      <motion.div
        className={styles.Thumb}
        style={{
          backgroundColor: "var(--clr-switch-thumb)",
        }}
        layout
        transition={{
          type: "spring",
          duration: 0.2,
          bounce: 0.4,
        }}
      ></motion.div>
    </button>
  );
}
