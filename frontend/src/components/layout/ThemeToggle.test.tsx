import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { THEME_KEY } from "../../lib/theme";
import { ThemeToggle } from "./ThemeToggle";

const html = document.documentElement;

afterEach(() => {
  localStorage.clear();
  delete html.dataset.theme;
});

it("offers dark mode in light mode", () => {
  render(<ThemeToggle />);
  const button = screen.getByRole("button", { name: "Dark mode" });
  expect(button).toHaveAttribute("aria-pressed", "false");
  expect(html).not.toHaveAttribute("data-theme");
});

it("switches to dark mode, saves the choice, and switches back", async () => {
  const user = userEvent.setup();
  render(<ThemeToggle />);
  await user.click(screen.getByRole("button", { name: "Dark mode" }));
  expect(html).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  const button = screen.getByRole("button", { name: "Light mode" });
  expect(button).toHaveAttribute("aria-pressed", "true");

  await user.click(button);
  expect(html).not.toHaveAttribute("data-theme");
  expect(localStorage.getItem(THEME_KEY)).toBe("light");
  expect(screen.getByRole("button", { name: "Dark mode" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

it("starts in dark mode when the inline script has set it", () => {
  html.dataset.theme = "dark";
  render(<ThemeToggle />);
  expect(screen.getByRole("button", { name: "Light mode" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("works with Enter and Space", async () => {
  const user = userEvent.setup();
  render(<ThemeToggle />);
  await user.tab();
  expect(screen.getByRole("button", { name: "Dark mode" })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(html).toHaveAttribute("data-theme", "dark");
  await user.keyboard(" ");
  expect(html).not.toHaveAttribute("data-theme");
});

it("keeps text typed in an open form when switching (R50)", async () => {
  const user = userEvent.setup();
  render(
    <>
      <input aria-label="Name" />
      <ThemeToggle />
    </>,
  );
  await user.type(screen.getByLabelText("Name"), "Data warehouse");
  await user.click(screen.getByRole("button", { name: "Dark mode" }));
  expect(screen.getByLabelText("Name")).toHaveValue("Data warehouse");
});
