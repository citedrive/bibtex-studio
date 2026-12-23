import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { ReactNode } from "react";
import styles from "./styles.module.css";

type AlertDialogCompositionProps = {
  title: string;
  description?: string;
  children?: ReactNode;
  triggerButton?: ReactNode;
  onOpenChange?: (open: boolean) => void;
};

const AlertDialogComposition = ({
  triggerButton,
  title,
  description,
  children,
  onOpenChange,
}: AlertDialogCompositionProps) => {
  return (
    <AlertDialog.Root
      onOpenChange={onOpenChange}
    >
      {triggerButton && (
        <AlertDialog.Trigger asChild>{triggerButton}</AlertDialog.Trigger>
      )}
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={styles.Overlay} />
        <AlertDialog.Content
          className={styles.AlertDialogWrapper}
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          <header className={styles.DialogHeader}>
            <AlertDialog.Title className={styles.Title}>
              {title}
            </AlertDialog.Title>
          </header>

          <div className={styles.AlertDialogInner}>
            {description && (
              <AlertDialog.Description className="fs-14">
                {description}
              </AlertDialog.Description>
            )}
            {children}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
};

export default AlertDialogComposition;
