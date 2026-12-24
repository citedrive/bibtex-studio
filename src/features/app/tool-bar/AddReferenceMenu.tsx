import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "../../../components/button/Button";
import Dropdown, { DropdownMenuGroup } from "../../../components/dropdown/Dropdown";
import dropdownStyles from "../../../components/dropdown/dropdown.module.css";
import DialogContent, { type AddReferenceMode } from "../../prompt-bar/components/DialogContent";
import styles from "../../prompt-bar/styles.module.css";

export default function AddReferenceMenu() {
  const [mode, setMode] = useState<AddReferenceMode | null>(null);

  const close = () => setMode(null);

  return (
    <>
      <Dropdown
        label={"Add Reference"}
        alignment="start"
        trigger={<Button primary size="md" label={"+ Add Reference"} hashpopup="menu" />}
      >
        <DropdownMenuGroup>
          <DropdownMenu.Item className={dropdownStyles.DropdownItem} onSelect={() => setMode("manual")}>
            {"Manual Entry"}
          </DropdownMenu.Item>
          <DropdownMenu.Item className={dropdownStyles.DropdownItem} onSelect={() => setMode("crossref")}>
            {"Search Crossref"}
          </DropdownMenu.Item>
          <DropdownMenu.Item className={dropdownStyles.DropdownItem} onSelect={() => setMode("import")}>
            {"Import BibTeX"}
          </DropdownMenu.Item>
        </DropdownMenuGroup>
      </Dropdown>

      <AnimatePresence>
        {mode ? (
          <>
            <motion.div
              onClick={close}
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.8 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={styles.Overlay}
              aria-hidden={true}
            />
            <DialogContent open mode={mode} onClose={close} />
          </>
        ) : null}
      </AnimatePresence>
    </>
  );
}
