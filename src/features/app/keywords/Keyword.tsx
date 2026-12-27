import styles from "./keyword.module.css";
import { toggleTag, tagStore } from "../../../core/stores/tagStore";
import { useStore } from "@nanostores/react";
import capitalize from "../../../utils/capitalize";

export function Keyword({ id, keyword }: { id: string; keyword: string }) {
  const activeTags = useStore(tagStore);
  const active = activeTags.includes(keyword);

  return (
    <button
      key={id}
      role="switch"
      aria-checked={active}
      className={
        active ? `${styles.Keyword} ${styles.KeywordActive}` : styles.Keyword
      }
      onClick={(e) => {
        e.stopPropagation();
        toggleTag(keyword);
      }}
    >
      {capitalize(keyword)}
    </button>
  );
}
