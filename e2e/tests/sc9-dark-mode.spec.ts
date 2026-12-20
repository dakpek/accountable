import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { expect, resetData, rowAction, test } from "../fixtures";

test.beforeAll(() => resetData());

const shots = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots");

const LIGHT_PAGE = "rgb(240, 244, 245)"; // #F0F4F5
const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E
const BLACK = "rgb(0, 0, 0)";
const SEA_MIST = "rgb(205, 216, 219)"; // #CDD8DB
const RAISED = "rgb(11, 43, 54)"; // #0B2B36, decision 14

function css(target: Locator, property: string): Promise<string> {
  return target.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}

function modeButton(page: Page): Locator {
  return page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^(Dark|Light) mode$/ });
}

async function expectMode(page: Page, mode: "light" | "dark") {
  const html = page.locator("html");
  if (mode === "dark") await expect(html).toHaveAttribute("data-theme", "dark");
  else await expect(html).not.toHaveAttribute("data-theme");
  expect(await css(page.locator("body"), "background-color")).toBe(mode === "dark" ? DARK_PAGE : LIGHT_PAGE);
  await expect(modeButton(page)).toHaveText(mode === "dark" ? "Light mode" : "Dark mode");
  await expect(modeButton(page)).toHaveAttribute("aria-pressed", String(mode === "dark"));
}

test("SC9: opens in light mode", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("summary-sentence")).toBeVisible();
  await expectMode(page, "light");
});

test("SC9: the button switches every page and is remembered", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("summary-sentence")).toBeVisible();
  await modeButton(page).click();
  await expectMode(page, "dark");
  expect(await css(page.getByRole("navigation", { name: "Main" }), "background-color")).toBe(BLACK);
  expect(await css(page.getByRole("region", { name: "Last 12 months" }), "background-color")).toBe(BLACK);

  await page.reload();
  await expectMode(page, "dark");
  const pages: [string, () => Promise<void>][] = [
    ["/pipeline", () => expect(page.getByTestId("deal-card").first()).toBeVisible()],
    ["/deals", () => expect(page.locator("tbody tr").first()).toBeVisible()],
    ["/deals/abc", () => expect(page.getByText("That deal doesn't exist. It may have been deleted.")).toBeVisible()],
  ];
  for (const [url, ready] of pages) {
    await page.goto(url);
    await ready();
    await expectMode(page, "dark");
  }
  await page.goto("/deals");
  await page.locator("tbody tr").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectMode(page, "dark");

  await modeButton(page).click();
  await expectMode(page, "light");
  await page.reload();
  await expectMode(page, "light");
});

test("SC9: a saved choice applies on load", async ({ page }) => {
  // Set before the first visit, as a previous visit would have left it. Only the inline
  // script in index.html applies it on load, so this proves it reads the same key as the app.
  await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
  await page.goto("/pipeline");
  await expect(page.getByTestId("deal-card").first()).toBeVisible();
  await expectMode(page, "dark");
});

test("SC9: opens in light mode when the browser can't read storage", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new Error("blocked");
    };
  });
  const warnings: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "warning") warnings.push(message.text());
  });
  await page.goto("/");
  await expect(page.getByTestId("summary-sentence")).toBeVisible();
  await expectMode(page, "light");
  expect(warnings.some((w) => w.includes("couldn't read the saved light or dark mode"))).toBe(true);
  await modeButton(page).click();
  await expectMode(page, "dark");
});

test("SC9: charts, dialogs and messages follow the mode", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
  await page.goto("/");
  const chart = page.getByTestId("revenue-chart");
  await expect(chart.locator(".recharts-area-curve")).toBeVisible();
  expect(await css(chart.locator(".recharts-cartesian-grid-horizontal line").first(), "stroke")).toBe(
    "rgb(17, 48, 58)", // --chart-grid
  );
  // Axis labels: the money axis gets its color as an SVG attribute, the months through style.
  for (const axis of [".recharts-yAxis-tick-labels text", ".recharts-xAxis-tick-labels text"]) {
    expect(await css(chart.locator(axis).first(), "fill")).toBe("rgb(143, 169, 177)"); // --ink-soft
  }
  expect(await css(chart.locator(".recharts-area-curve"), "stroke")).toBe("rgb(61, 227, 182)"); // light Sea Green

  await page.goto("/deals");
  const first = (await page.locator("tbody tr td:first-child").first().innerText()).trim();
  await rowAction(page, first, "Edit");
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await expect(dialog).toBeVisible();
  expect(await css(dialog, "background-color")).toBe(BLACK);
  expect(await css(dialog, "color")).toBe(SEA_MIST);
  await dialog.getByRole("button", { name: "Save" }).click();
  const toast = page.locator("[data-sonner-toast]");
  await expect(toast).toHaveText(/Deal saved/);
  expect(await css(toast, "background-color")).toBe(RAISED);
  expect(await css(toast, "color")).toBe(SEA_MIST);

  await page.goto("/pipeline");
  const negotiation = page.locator("[data-stage=negotiation] header");
  await expect(negotiation).toBeVisible();
  expect(await css(negotiation, "background-color")).toBe(SEA_MIST);
  expect(await css(negotiation, "color")).toBe("rgb(7, 59, 76)"); // Midnight
});

test("SC9: a screenshot of the dashboard and the pipeline in dark mode is saved for review", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
  const pages: [string, string, () => Promise<void>][] = [
    ["dashboard-dark", "/", () => expect(page.getByTestId("revenue-chart").locator(".recharts-area-curve")).toBeVisible()],
    ["pipeline-dark", "/pipeline", () => expect(page.getByTestId("deal-card").first()).toBeVisible()],
  ];
  for (const [name, url, ready] of pages) {
    await page.goto(url);
    await ready();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
  }
});
