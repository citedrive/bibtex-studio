import { useState, useCallback } from "react";
import * as Toast from "@radix-ui/react-toast";
import "./styles.css";

// Toast State Type
type ToastState = {
  open: boolean;
  message: string;
  type: "success" | "warning" | "error" | null;
};

// Extend Window interface to include alertToast
declare global {
  interface Window {
    alertToast: (
      message: string,
      type: "success" | "warning" | "error"
    ) => void;
  }
}

// Toast Manager Component
const ToastManager = () => {
  const [toastState, setToastState] = useState<ToastState>({
    open: false,
    message: "",
    type: null,
  });

  // Function to trigger the toast
  const alertToast = useCallback(
    (message: string, type: "success" | "warning" | "error") => {
      setToastState({ open: true, message, type });

      // Auto-hide the toast after 5 seconds
      setTimeout(
        () => setToastState({ open: false, message: "", type: null }),
        3000
      );
    },
    []
  );

  // Attach alertToast to the window object for global access
  if (typeof window !== "undefined") {
    window.alertToast = alertToast;
  }

  const toastClassNames = `ToastRoot ${
    toastState.type ? `Toast-${toastState.type}` : ""
  }`;

  return (
    <Toast.Provider swipeDirection="right">
      <Toast.Root
        className={toastClassNames}
        open={toastState.open}
        onOpenChange={(isOpen) =>
          setToastState((prev) => ({ ...prev, open: isOpen }))
        }
      >
        <Toast.Title className="ToastTitle">{toastState.message}</Toast.Title>
        <Toast.Description className="visually-hidden">
          {toastState.message}
        </Toast.Description>
        <Toast.Action className="ToastAction" asChild altText="Undo">
          <button style={{ background: "none", border: "none", fill: "white" }}>
            <svg
              width="15"
              height="15"
              viewBox="0 0 15 15"
              fill="white"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M12.8536 2.85355C13.0488 2.65829 13.0488 2.34171 12.8536 2.14645C12.6583 1.95118 12.3417 1.95118 12.1464 2.14645L7.5 6.79289L2.85355 2.14645C2.65829 1.95118 2.34171 1.95118 2.14645 2.14645C1.95118 2.34171 1.95118 2.65829 2.14645 2.85355L6.79289 7.5L2.14645 12.1464C1.95118 12.3417 1.95118 12.6583 2.14645 12.8536C2.34171 13.0488 2.65829 13.0488 2.85355 12.8536L7.5 8.20711L12.1464 12.8536C12.3417 13.0488 12.6583 13.0488 12.8536 12.8536C13.0488 12.6583 13.0488 12.3417 12.8536 12.1464L8.20711 7.5L12.8536 2.85355Z"
                fill="white"
                fill-rule="evenodd"
                clip-rule="evenodd"
              ></path>
            </svg>
          </button>
        </Toast.Action>
      </Toast.Root>
      <Toast.Viewport className="ToastViewport" />
    </Toast.Provider>
  );
};

// Toast Provider Component
export const ToastProvider = () => {
  return <ToastManager />;
};
