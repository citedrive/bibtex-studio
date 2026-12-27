import styles from "./tag.module.css";

export const OwnerTag = () => (
  <div className={`${styles.Tag} ${styles["--owner"]}`}>Owner</div>
);
export const AdminTag = () => (
  <div className={`${styles.Tag} ${styles["--owner"]}`}>Admin</div>
);
export const EditorTag = () => (
  <div className={`${styles.Tag} ${styles["--editor"]}`}>Editor</div>
);
export const ViewerTag = () => (
  <div className={`${styles.Tag} ${styles["--viewer"]}`}>Viewer</div>
);

export const ArticleTag = () => (
  <div className={`mono ${styles.TypeTag} ${styles["--article"]}`}>
    @article
  </div>
);
export const BookTag = () => (
  <div className={`mono ${styles.TypeTag} ${styles["--book"]}`}>@book</div>
);

