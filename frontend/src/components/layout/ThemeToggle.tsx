import { Moon, Sun } from "lucide-react";
import { applyTheme, currentTheme, saveTheme, useTheme } from "../../lib/theme";
import s from "./layout.module.css";

/** The sidebar button that switches light and dark mode (R50). It names the mode it switches to. */
export function ThemeToggle() {
  const dark = useTheme() === "dark";

  function toggle() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
    saveTheme(next);
  }

  return (
    <button type="button" className={s.themeToggle} aria-pressed={dark} onClick={toggle}>
      {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
      {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}
