import * as Dialog from "@radix-ui/react-dialog";
import { ReactNode } from "react";
import styles from "./styles.module.css";

type DialogCompositionProps = {
  title: string;
  description?: string;
  children?: ReactNode;
  actions?: ReactNode;
  triggerButton?: ReactNode;
  width?: string;
  height?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onOpenAutoFocus?: (e: Event) => void;
  onInteractOutside?: Dialog.DialogContentProps["onInteractOutside"];
  overflowVisible?: boolean;
};

const DialogComposition = ({
  triggerButton,
  title,
  description,
  children,
  width,
  height,
  open,
  onOpenChange,
  onOpenAutoFocus,
  onInteractOutside,
  overflowVisible,
}: DialogCompositionProps) => {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {triggerButton && (
        <Dialog.Trigger asChild>{triggerButton}</Dialog.Trigger>
      )}
      <Dialog.Portal>
        <Dialog.Overlay className={styles.Overlay} />
        <Dialog.Content
          style={{ width: width, height: height }}
          className={`${styles.DialogWrapper}${overflowVisible ? ` ${styles.DialogWrapperVisible}` : ""}`}
          onClick={(e) => {
            e.stopPropagation();
          }}
          onOpenAutoFocus={onOpenAutoFocus}
          onInteractOutside={onInteractOutside}
        >
          <header className={styles.DialogHeader}>
            <Dialog.Title className="fs-12 fw-500">{title}</Dialog.Title>
            {description && (
              <Dialog.Description className="fs-12 fw-500">
                {description}
              </Dialog.Description>
            )}
          </header>

          <div className={styles.DialogInner}>{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};


export default DialogComposition;
