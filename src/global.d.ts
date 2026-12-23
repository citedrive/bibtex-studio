declare global {
  interface Window {
    alertToast: (
      message: string,
      type: "success" | "warning" | "error",
    ) => void;
  }
}

export {};
