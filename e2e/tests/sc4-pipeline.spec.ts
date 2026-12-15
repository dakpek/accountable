import type { Page } from "@playwright/test";
import { columnNames, drag, expect, getJson, localToday, pick, resetData, row, test } from "../fixtures";

interface Deal {
  id: number;
  name: string;
  stage: string;
  position: number;
  probability: number;
  value: number;
  close_date: string;
  lost_reason: string | null;
}

test.beforeEach(() => resetData());

const card = (page: Page, stage: string, name: string) =>
  page.locator(`[data-stage=${stage}] [data-testid=deal-card]`, { has: page.getByText(name, { exact: true }) });

async function openBoard(page: Page) {
  await page.goto("/pipeline");
  await expect(page.getByTestId("deal-card").first()).toBeVisible();
}

test("SC4: dragging a card to another column changes stage, probability and totals at once", async ({ page, request }) => {
  await openBoard(page);
  const [moving] = await columnNames(page, "new");
  const [target] = await columnNames(page, "qualified");
  const expectedBefore = await page.getByTestId("expected-revenue").innerText();
  const qualifiedCountBefore = Number(await page.locator("[data-stage=qualified] [data-testid=column-count]").innerText());

  // Hold the save so the board can be checked before the response arrives.
  let release: () => void = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });

  await drag(page, card(page, "new", moving), card(page, "qualified", target));
  await expect(card(page, "qualified", moving)).toBeVisible();
  await expect(page.locator("[data-stage=qualified] [data-testid=column-count]")).toHaveText(String(qualifiedCountBefore + 1));
  await expect(page.getByTestId("expected-revenue")).not.toHaveText(expectedBefore);
  release();
  await page.waitForResponse((r) => r.url().includes("/move") && r.ok());
  await page.unroute("**/api/deals/*/move");

  const deals = await getJson<Deal[]>(request, "/deals");
  const moved = deals.find((d) => d.name === moving)!;
  expect(moved.stage).toBe("qualified");
  expect(moved.probability).toBe(20);

  await page.goto("/deals");
  await page.getByRole("searchbox").fill(moving);
  await expect(row(page, moving)).toContainText("Qualified");
  await expect(row(page, moving)).toContainText("20%");
});

test("SC4: positions are kept after a refresh, within a column and in the middle of another", async ({ page }) => {
  await openBoard(page);
  const qualified = await columnNames(page, "qualified");
  const last = qualified[qualified.length - 1];
  await drag(page, card(page, "qualified", last), card(page, "qualified", qualified[0]));
  await expect.poll(() => columnNames(page, "qualified")).toEqual([last, ...qualified.slice(0, -1)]);
  await page.waitForLoadState("networkidle");

  const proposal = await columnNames(page, "proposal");
  const [moving] = await columnNames(page, "new");
  await drag(page, card(page, "new", moving), card(page, "proposal", proposal[1]));
  await expect(card(page, "proposal", moving)).toBeVisible();
  const proposalAfter = await columnNames(page, "proposal");
  const index = proposalAfter.indexOf(moving);
  expect(index).toBeGreaterThan(0);
  expect(index).toBeLessThan(proposalAfter.length - 1);
  await page.waitForLoadState("networkidle");

  await page.reload();
  await expect(page.getByTestId("deal-card").first()).toBeVisible();
  expect(await columnNames(page, "qualified")).toEqual([last, ...qualified.slice(0, -1)]);
  expect(await columnNames(page, "proposal")).toEqual(proposalAfter);
});

test("SC4: dropping on Lost asks for a reason", async ({ page, request }) => {
  await openBoard(page);
  const [moving] = await columnNames(page, "negotiation");
  const [firstLost] = await columnNames(page, "lost");
  await drag(page, card(page, "negotiation", moving), card(page, "lost", firstLost));
  const dialog = page.getByRole("dialog", { name: "Why was it lost?" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Lost reason").fill("Went with a cheaper vendor");
  await dialog.getByRole("button", { name: "Save reason" }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page, "lost", moving)).toBeVisible();
  await expect
    .poll(async () => (await getJson<Deal[]>(request, "/deals")).find((d) => d.name === moving)?.lost_reason)
    .toBe("Went with a cheaper vendor");
  const deal = (await getJson<Deal[]>(request, "/deals")).find((d) => d.name === moving)!;
  expect(deal.stage).toBe("lost");
  expect(deal.probability).toBe(0);
});

test("SC4: a deal added from a column lands at the bottom of that column", async ({ page }) => {
  await openBoard(page);
  await page.locator("[data-stage=proposal]").getByRole("button", { name: "+ Add deal" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel(/^Stage/)).toHaveValue("proposal");
  await dialog.getByLabel(/^Name/).fill("Harbor cameras");
  await pick(page, /^Organization/, "Ferrous Works");
  await dialog.getByLabel(/^Value/).fill("12000");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => (await columnNames(page, "proposal")).at(-1)).toBe("Harbor cameras");
});

test("SC4: late deals carry a Late badge on the board and in the table", async ({ page, request }) => {
  const today = localToday();
  const late = (await getJson<Deal[]>(request, "/deals")).filter(
    (d) => !["won", "lost"].includes(d.stage) && d.close_date < today,
  );
  expect(late.length).toBeGreaterThan(0);
  await openBoard(page);
  for (const d of late) await expect(card(page, d.stage, d.name).getByText("Late", { exact: true })).toBeVisible();
  await expect(page.getByText("Late", { exact: true })).toHaveCount(late.length);

  await page.goto("/deals");
  for (const d of late) await expect(row(page, d.name).getByText("Late", { exact: true })).toBeVisible();
});

test("SC4: a card can be moved with the keyboard", async ({ page, request }) => {
  await openBoard(page);
  const [moving] = await columnNames(page, "new");
  await card(page, "new", moving).focus();
  await expect(card(page, "new", moving)).toBeFocused();
  // Pause between keys, as a person would, so each step is measured before the next.
  for (const key of ["Space", "ArrowRight", "Space"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
  }
  await expect(card(page, "qualified", moving)).toBeVisible();
  await expect
    .poll(async () => (await getJson<Deal[]>(request, "/deals")).find((d) => d.name === moving)?.stage)
    .toBe("qualified");
});

test("SC4: on the deal page, only a change to Lost asks for a reason", async ({ page, request }) => {
  const deals = await getJson<Deal[]>(request, "/deals");
  const stages = page.getByRole("radiogroup", { name: "Stage" });
  const dialog = page.getByRole("dialog", { name: "Why was it lost?" });

  await page.goto(`/deals/${deals.find((d) => d.stage === "new")!.id}`);
  await stages.getByRole("radio", { name: "Lost" }).click();
  await dialog.getByLabel("Lost reason").fill("Budget was cut");
  await dialog.getByRole("button", { name: "Save reason" }).click();
  await expect(page.getByText("Budget was cut")).toBeVisible();

  // Already Lost: nothing to ask, and the reason stays.
  await stages.getByRole("radio", { name: "Lost" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Budget was cut")).toBeVisible();
});

test("SC4: Enter opens a card without picking it up", async ({ page }) => {
  await openBoard(page);
  await page.getByTestId("deal-card").first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const description = page.getByLabel("Description");
  await description.click();
  // A drag left running would swallow the first space.
  await page.keyboard.type("Called about pricing");
  await expect(description).toHaveValue("Called about pricing");
});

test("SC4: a refused move to Lost puts the card back and stops asking for a reason", async ({ page, consoleErrors }) => {
  let refuse = () => {};
  const held = new Promise<void>((resolve) => (refuse = resolve));
  await page.route(/\/move$/, async (route) => {
    await held;
    await route.fulfill({ status: 500, contentType: "application/json", body: '{"detail":"Try again."}' });
  });
  await openBoard(page);
  const [moving] = await columnNames(page, "negotiation");
  const [firstLost] = await columnNames(page, "lost");
  await drag(page, card(page, "negotiation", moving), card(page, "lost", firstLost));
  const dialog = page.getByRole("dialog", { name: "Why was it lost?" });
  await expect(dialog).toBeVisible();
  refuse();
  await expect(page.getByText("The move wasn't saved. Try again.")).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(card(page, "negotiation", moving)).toBeVisible();
  // The browser's own line for the refused request is the only error expected.
  expect(consoleErrors).toHaveLength(1);
  expect(consoleErrors.pop()).toContain("500");
});
