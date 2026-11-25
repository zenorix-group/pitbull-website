import { useCallback, useEffect, useState } from "react";

// Admin panel colour theme. Dark is the default; "light" is opt-in and remembered per browser.
// The theme is applied as data-admin-theme on <html>, which admin-theme.css reads.
const STORAGE_KEY = "pitbull-admin-theme";
const EVENT = "pitbull-admin-theme-change";

const readTheme = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
};

const applyTheme = (theme) => {
  document.documentElement.setAttribute("data-admin-theme", theme);
};

export default function useAdminTheme() {
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Keep every component using the hook (desktop sidebar, mobile drawer) in sync.
  useEffect(() => {
    const sync = () => setTheme(readTheme());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  const toggleTheme = useCallback(() => {
    const next = readTheme() === "light" ? "dark" : "light";
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage blocked: the switch still works for this page view.
    }
    setTheme(next);
    applyTheme(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { theme, toggleTheme };
}
