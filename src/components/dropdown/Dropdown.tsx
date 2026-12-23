import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { motion } from "motion/react";
import { ReactNode } from "react";
import styles from "./dropdown.module.css";


export function DropdownItem({
  label,
  icon,
}: {
  label: string;
  icon?: ReactNode;
}) {
  return (
    <DropdownMenu.Item className={styles.DropdownItem}>
      {icon} <span>{label}</span>
    </DropdownMenu.Item>
  );
}

export const DropdownMenuGroup = ({ children }: { children: ReactNode }) => (
  <DropdownMenu.Group className={styles.DropdownMenuGroup}>
    {children}
  </DropdownMenu.Group>
);

export const DropdownSeperator = () => (
  <DropdownMenu.Separator className={styles.DropdownSeperator} />
);

export const DropdownMenuLabel = ({ label }: { label: string }) => (
  <DropdownMenu.Label className={styles.DropdownMenuLabel}>
    {label}
  </DropdownMenu.Label>
);

export default function Dropdown({
  label,
  trigger,
  children,
  alignment,
}: {
  label: string;
  trigger: ReactNode;
  children: React.ReactNode;
  alignment: "start" | "center" | "end";
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
      <DropdownMenu.Content
        asChild
        align={alignment}
        sideOffset={4}
        className={styles.DropdownContent}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          <DropdownMenu.Label className="visually-hidden">
            {label}
          </DropdownMenu.Label>
          {children}
        </motion.div>
      </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
