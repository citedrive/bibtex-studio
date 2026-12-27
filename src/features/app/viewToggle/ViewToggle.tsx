import styles from "./view_toggle.module.css";
import { motion } from "motion/react";
export default function ViewToggle({
  view,
  setView,
}: {
  view: boolean;
  setView: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  function toggleView() {
    setView(!view);
  }

  return (
    <div
      className={styles.ViewToggle}
      style={{
        justifyContent: `flex-${view ? "end" : "start"}`,
      }}
    >
      <motion.div
        layout
        aria-hidden
        className={styles.ToggleIndicator}
        transition={{
          type: "spring",
          visualDuration: 0.2,
          bounce: 0.4,
        }}
      ></motion.div>
      <div
        className={styles.ToggleButtonGroup}
        role="group"
        aria-label={"Toggle between views"}
      >
        <button
          onClick={toggleView}
          className={styles.ToggleButton}
          aria-pressed={view === false}
        >
          <span className="visually-hidden">{"Compact view"}</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            // class="lucide lucide-rows4-icon lucide-rows-4"
          >
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M21 7.5H3" />
            <path d="M21 12H3" />
            <path d="M21 16.5H3" />
          </svg>
        </button>
        <button
          onClick={toggleView}
          className={styles.ToggleButton}
          aria-pressed={view === true}
        >
          <span className="visually-hidden">{"Extended view"}</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            // class="lucide lucide-rows2-icon lucide-rows-2"
          >
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M3 12h18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
