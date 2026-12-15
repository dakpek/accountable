import type { Page } from "@playwright/test";
import { expect, getJson, localToday, pick, resetData, test } from "../fixtures";

test.beforeAll(() => resetData());

interface Dashboard {
  summary: { won_count: number; won_value: number; open_count: number; open_value: number; expected_revenue: number; overdue_follow_ups: number };
  facts: { win_rate: number | null; late_deals: number };
}

const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const flat = (s: string) => s.replace(/\s+/g, " ");

async function checkFigures(page: Page, d: Dashboard) {
  const sentence = page.getByTestId("summary-sentence");
  await expect(sentence).toBeVisible();
  const text = flat(await sentence.innerText());
  const s = d.summary;
  expect(text).toContain(`won ${s.won_count} deal`);
  expect(text).toContain(money(s.won_value));
  expect(text).toContain(`${s.open_count} open deal`);
  expect(text).toContain(money(s.open_value));
  expect(text).toContain(money(s.expected_revenue));
  if (s.overdue_follow_ups > 0) expect(text).toContain(`${s.overdue_follow_ups} follow-up`);
  if (d.facts.win_rate !== null) await expect(page.getByTestId("fact-win-rate")).toContainText(`${d.facts.win_rate}%`);
  await expect(page.getByTestId("fact-late")).toContainText(String(d.facts.late_deals));
}

test("SC6: the dashboard's figures match the data, and change with it", async ({ page, request }) => {
  const today = localToday();
  const before = await getJson<Dashboard>(request, `/dashboard?today=${today}`);
  await page.goto("/");
  await checkFigures(page, before);

  // Mark an open deal Won.
  const deals = await getJson<{ id: number; name: string; stage: string; value: number }[]>(request, "/deals");
  const deal = deals.find((d) => d.stage === "negotiation")!;
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("radiogroup", { name: "Stage" }).getByRole("radio", { name: "Won" }).click();
  await expect(page.getByRole("radiogroup", { name: "Stage" }).getByRole("radio", { name: "Won" })).toBeChecked();

  // Add an overdue follow-up.
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Description/).fill("Send the welcome pack");
  await dialog.getByLabel("Follow-up date").fill("2020-01-01");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /Dashboard/ }).click();
  const after = await getJson<Dashboard>(request, `/dashboard?today=${today}`);
  expect(after.summary.won_count).toBe(before.summary.won_count + 1);
  expect(after.summary.won_value).toBe(before.summary.won_value + deal.value);
  expect(after.summary.open_count).toBe(before.summary.open_count - 1);
  expect(after.summary.overdue_follow_ups).toBe(before.summary.overdue_follow_ups + 1);
  await expect(page.getByTestId("summary-sentence")).toContainText(money(after.summary.won_value));
  await checkFigures(page, after);
});

test("SC6: a deal added as Won counts in this month's figures", async ({ page, request }) => {
  const won = async () =>
    (await getJson<{ summary: { won_count: number; won_value: number } }>(request, `/dashboard?today=${localToday()}`)).summary;
  const before = await won();
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal +" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Name/).fill("Signed on the spot");
  await pick(page, /^Organization/, "Ferrous Works");
  await dialog.getByLabel(/^Value/).fill("5000");
  await dialog.getByLabel(/^Stage/).selectOption("won");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  expect(await won()).toMatchObject({ won_count: before.won_count + 1, won_value: before.won_value + 5000 });
});
