import { expect, resetData, test } from "../fixtures";

test.beforeAll(() => resetData());

test("SC1: opens on the dashboard with sample data on every screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("summary-sentence")).toContainText("This month you've won");
  await expect(page.getByTestId("revenue-chart")).toBeVisible();
  await expect(page.getByTestId("recent-entry").first()).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Main" });
  for (const name of ["Dashboard", "Pipeline", "Deals", "Contacts", "Organizations"]) {
    await expect(nav.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }

  await nav.getByRole("link", { name: /Pipeline/ }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.getByTestId("deal-card").first()).toBeVisible();
  expect(await page.getByTestId("deal-card").count()).toBeGreaterThan(20);

  await nav.getByRole("link", { name: /Deals/ }).click();
  await expect(page.getByRole("heading", { name: "Deals" })).toBeVisible();
  await expect.poll(() => page.locator("tbody tr").count()).toBeGreaterThan(25);

  await nav.getByRole("link", { name: /Contacts/ }).click();
  await expect(page.locator("tbody tr")).toHaveCount(40);

  await nav.getByRole("link", { name: /Organizations/ }).click();
  await expect(page.locator("tbody tr")).toHaveCount(15);

  await page.locator("tbody tr").first().click();
  await expect(page.getByRole("heading", { name: "Contacts" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deals" })).toBeVisible();
});
