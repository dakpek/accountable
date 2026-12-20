import { THEME_KEY, applyTheme, currentTheme, readTheme, saveTheme } from "./theme";

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});

it("uses the key and values the inline script in index.html reads", () => {
  expect(THEME_KEY).toBe("accountable-theme");
  saveTheme("dark");
  expect(localStorage.getItem("accountable-theme")).toBe("dark");
  saveTheme("light");
  expect(localStorage.getItem("accountable-theme")).toBe("light");
});

it("gives light mode when nothing is stored", () => {
  expect(readTheme()).toBe("light");
});

it("gives dark mode only when dark is stored", () => {
  localStorage.setItem(THEME_KEY, "dark");
  expect(readTheme()).toBe("dark");
  for (const other of ["light", "Dark", "", "night"]) {
    localStorage.setItem(THEME_KEY, other);
    expect(readTheme()).toBe("light");
  }
});

it("gives light mode when storage can't be read", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(readTheme()).toBe("light");
});

it("warns, without throwing, when the choice can't be saved", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(() => saveTheme("dark")).not.toThrow();
  expect(warn).toHaveBeenCalledOnce();
});

it("sets data-theme on <html> for dark mode and removes it for light", () => {
  applyTheme("dark");
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  expect(currentTheme()).toBe("dark");
  applyTheme("light");
  expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  expect(currentTheme()).toBe("light");
});
