import { useNavigate } from "react-router-dom";

import ChevronLeft from "../../assets/icons/ChevronLeft";
import { Button } from "../../components/button/Button";

import styles from "./styles.module.css";

export function JabRefBackButton() {
  const navigate = useNavigate();

  return (
    <div className={styles.pageHeader}>
      <Button
        size="md"
        label="Back"
        withIcon
        icon={<ChevronLeft />}
        onClick={() => navigate("/")}
      />
    </div>
  );
}
