import { useSyncExternalStore } from "react";

/**
 * The light or dark mode, kept in the browser rather than the database (decision 12).
 * The inline script in index.html reads the saved mode before the first paint (R51),
 * with the same key and values: keep the two in step.
 */
export type Theme = "light" | "dark";

export const THEME_KEY = "accountable-theme";

/** Remember the mode. If the browser can't store it, the mode still applies for this visit. */
export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.warn("Accountable couldn't save the light or dark mode in this browser.", error);
  }
}

/** Show the mode now: the tokens in tokens.css follow the attribute on <html>. */
export function applyTheme(theme: Theme): void {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
}

/** The mode on screen, as the inline script or the button left it. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/** The mode on screen, for components that draw differently in each (the button, the toasts). */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}
