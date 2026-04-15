import { useState, useEffect } from "react";

type Theme = "dark" | "light";

const STORAGE_KEY = "nexpay_theme";

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(theme);
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as Theme | null;
    return stored === "light" ? "light" : "dark";
  });

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = (t: Theme) => {
    localStorage.setItem(STORAGE_KEY, t);
    setThemeState(t);
    applyTheme(t);
  };

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  return { theme, setTheme, toggleTheme };
}

// Call this once at app startup (before React renders) to avoid flash
export function initTheme() {
  const stored = localStorage.getItem(STORAGE_KEY) as Theme | null;
  const theme = stored === "light" ? "light" : "dark";
  applyTheme(theme);
}
