import { motion } from "motion/react";
import styles from "../styles.module.css";
import { ReactNode } from "react";

export default function Dialog({
  open,
  labelledby,
  describedby,
  children,
  height,
  width
}: {
  open: boolean;
  labelledby: string;
  describedby: string;
  children: ReactNode;
  height?: string;
  width?: string;
}) {
  return (
    <div
      className={styles.Positioner}
      style={{
        zIndex: open ? "var(--z-index-modal" : "var(--z-index)",
      }}
    >
      <motion.div
        role="dialog"
        aria-labelledby={labelledby}
        aria-describedby={describedby}
        className={styles.PromptDialog}
        style={{ borderRadius: "16px", height: height, width: width }}
        layoutId="container"
        transition={{ type: "spring", duration: 0.6, bounce: 0.25 }}
      >
        <div className="flex-1 flex flex-col overflow-hidden">{children}</div>
      </motion.div>
    </div>
  );
}
