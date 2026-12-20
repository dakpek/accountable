import { act, renderHook } from "@testing-library/react";
import { THEME_KEY, applyTheme, currentTheme, saveTheme, useTheme } from "./theme";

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

it("keeps useTheme in step with the attribute on <html>", async () => {
  const { result, unmount } = renderHook(() => useTheme());
  expect(result.current).toBe("light");
  await act(async () => applyTheme("dark"));
  expect(result.current).toBe("dark");
  await act(async () => applyTheme("light"));
  expect(result.current).toBe("light");
  unmount();
});
