import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { applyTheme, currentTheme, saveTheme } from "../../lib/theme";
import s from "./layout.module.css";

/** The sidebar button that switches light and dark mode (R50). It names the mode it switches to. */
export function ThemeToggle() {
  // The inline script in index.html has already applied the saved mode.
  const [theme, setTheme] = useState(currentTheme);
  const dark = theme === "dark";

  function toggle() {
    const next = dark ? "light" : "dark";
    applyTheme(next);
    saveTheme(next);
    setTheme(next);
  }

  return (
    <button type="button" className={s.themeToggle} aria-pressed={dark} onClick={toggle}>
      {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
      {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}
