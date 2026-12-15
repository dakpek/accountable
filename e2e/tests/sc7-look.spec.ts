import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, resetData, test } from "../fixtures";

test.beforeAll(() => resetData());

const shots = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots");

test("SC7: the dashboard shows its charts", async ({ page }) => {
  await page.goto("/");
  const chart = page.getByTestId("revenue-chart");
  await expect(chart.locator(".recharts-area-curve")).toBeVisible();
  expect(await chart.locator(".recharts-bar-rectangle").count()).toBeGreaterThan(12);
  await expect(page.getByTestId("current-month-label")).toBeVisible();
  await expect(page.getByTestId("pipeline-bar")).toBeVisible();
  await expect(page.getByTestId("funnel")).toBeVisible();
  for (const stage of ["new", "qualified", "proposal", "negotiation", "won"]) {
    await expect(page.getByTestId(`funnel-${stage}`)).toBeVisible();
  }
});

test("SC7: the bundled fonts load with no outside network", async ({ page }) => {
  const outside: string[] = [];
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
  await page.goto("/");
  await expect(page.getByTestId("summary-sentence")).toBeVisible();
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(["16px 'Instrument Sans'", "italic 16px 'Instrument Serif'", "16px 'JetBrains Mono'"].map((f) => document.fonts.load(f)));
    return ["16px 'Instrument Sans'", "italic 16px 'Instrument Serif'", "16px 'JetBrains Mono'"].map((f) => document.fonts.check(f));
  });
  expect(loaded).toEqual([true, true, true]);
  const used = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")));
  expect(used).toEqual(expect.arrayContaining(["Instrument Sans", "Instrument Serif", "JetBrains Mono"]));
  expect(outside).toEqual([]);
});

test("SC7: a screenshot of each page is saved for review", async ({ page }) => {
  const pages: [string, string, () => Promise<void>][] = [
    ["dashboard", "/", () => expect(page.getByTestId("revenue-chart")).toBeVisible()],
    ["pipeline", "/pipeline", () => expect(page.getByTestId("deal-card").first()).toBeVisible()],
    ["deals", "/deals", () => expect(page.locator("tbody tr").first()).toBeVisible()],
    ["contacts", "/contacts", () => expect(page.locator("tbody tr").first()).toBeVisible()],
    ["organizations", "/organizations", () => expect(page.locator("tbody tr").first()).toBeVisible()],
  ];
  for (const [name, url, ready] of pages) {
    await page.goto(url);
    await ready();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
  }
  const records: [string, string][] = [
    ["deal", "/deals"],
    ["contact", "/contacts"],
    ["organization", "/organizations"],
  ];
  for (const [name, list] of records) {
    await page.goto(list);
    await page.locator("tbody tr").first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
  }
});
