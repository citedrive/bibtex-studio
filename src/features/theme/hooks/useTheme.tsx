import { useEffect, useState } from 'react';
import { setTheme, getSavedTheme, Theme } from '../theme';

export const useTheme = () => {
  const [theme, setThemeState] = useState<Theme>('light');

  useEffect(() => {
    const savedTheme = getSavedTheme();

    if (savedTheme) {
      setTheme(savedTheme);
      setThemeState(savedTheme);
    } else {
      const systemTheme: Theme =
        window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      setTheme(systemTheme);
      setThemeState(systemTheme);
    }
  }, []);

  const toggleTheme = () => {
    const newTheme: Theme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    setThemeState(newTheme);
  };

  return { theme, toggleTheme };
};