import { applyTheme } from "@citedrive/storybook/tokens";

export type Theme = "light" | "dark";

export const setTheme = (theme: Theme) => {
  applyTheme(document.documentElement, theme);
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
};

export const getSavedTheme = (): Theme | null => {
  return localStorage.getItem("theme") as Theme | null;
};
