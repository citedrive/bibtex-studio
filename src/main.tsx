import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyTheme } from "@citedrive/storybook/tokens";
import App from "./App.tsx";
import "./index.css";
import { getSavedTheme } from "./features/theme/theme";

const saved = getSavedTheme();
const theme =
  saved ??
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
applyTheme(document.documentElement, theme);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
