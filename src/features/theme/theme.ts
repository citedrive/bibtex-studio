export type Theme = "light" | "dark";

export const setTheme = (theme: Theme) => {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
};

export const getSavedTheme = (): Theme | null => {
  return localStorage.getItem("theme") as Theme | null;
};
