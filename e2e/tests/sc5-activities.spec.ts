import type { Page } from "@playwright/test";
import { addDays, expect, getJson, localToday, resetData, test } from "../fixtures";

test.beforeAll(() => resetData());

interface Deal {
  id: number;
  name: string;
  stage: string;
  contact_id: number | null;
}
interface Contact {
  id: number;
  name: string;
}

async function logActivity(page: Page, type: "Note" | "Call" | "Email", description: string, followUp?: string) {
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: type }).click();
  await dialog.getByLabel(/^Description/).fill(description);
  if (followUp) await dialog.getByLabel("Follow-up date").fill(followUp);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

test("SC5: activities on a contact and a deal, follow-ups on the dashboard, stage changes in the timeline", async ({ page, request }) => {
  const today = localToday();
  const deals = await getJson<Deal[]>(request, "/deals");
  const deal = deals.find((d) => d.stage === "proposal" && d.contact_id)!;
  const contact = (await getJson<Contact[]>(request, "/contacts")).find((c) => c.id !== deal.contact_id)!;

  // A note, a call and an email with a follow-up, on a contact.
  await page.goto(`/contacts/${contact.id}`);
  await logActivity(page, "Note", "Prefers mornings for calls");
  await logActivity(page, "Call", "Talked through the pricing");
  await logActivity(page, "Email", "Sent the pricing sheet", addDays(today, 3));
  const entries = page.getByRole("region", { name: "Timeline" }).getByTestId("timeline-entry");
  await expect(entries.nth(0)).toContainText("Sent the pricing sheet");
  await expect(entries.nth(1)).toContainText("Talked through the pricing");
  await expect(entries.nth(2)).toContainText("Prefers mornings for calls");

  // An overdue follow-up on a deal, then a stage change.
  await page.goto(`/deals/${deal.id}`);
  await logActivity(page, "Call", "Chase the signed order", addDays(today, -2));
  const dealEntries = page.getByRole("region", { name: "Timeline" }).getByTestId("timeline-entry");
  await expect(dealEntries.first()).toContainText("Chase the signed order");
  await page.getByRole("radiogroup", { name: "Stage" }).getByRole("radio", { name: "Negotiation" }).click();
  await expect(dealEntries.first()).toContainText("Moved from Proposal to Negotiation");

  // Both follow-ups on the dashboard: one coming up, one overdue.
  await page.goto("/");
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await followUps.getByRole("radio", { name: /Next 14 days/ }).click();
  await expect(followUps.getByTestId("follow-up").filter({ hasText: "Sent the pricing sheet" })).toBeVisible();
  await followUps.getByRole("radio", { name: /Overdue/ }).click();
  const overdue = followUps.getByTestId("follow-up").filter({ hasText: "Chase the signed order" });
  await expect(overdue).toBeVisible();
  await expect(page.getByTestId("overdue-sentence")).toBeVisible();

  // Mark it done and it leaves.
  await overdue.getByRole("checkbox", { name: "Mark done: Chase the signed order" }).click();
  await expect(overdue).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("follow-up").filter({ hasText: "Chase the signed order" })).toHaveCount(0);
  const dashboard = await getJson<{ follow_ups: { overdue: { description: string }[] } }>(request, `/dashboard?today=${today}`);
  expect(dashboard.follow_ups.overdue.map((a) => a.description)).not.toContain("Chase the signed order");
});

test("SC5: an activity logged right after a stage change shows above it", async ({ page, request }) => {
  const deal = (await getJson<Deal[]>(request, "/deals")).find((d) => d.stage === "new")!;
  await page.goto(`/deals/${deal.id}`);
  const entries = page.getByRole("region", { name: "Timeline" }).getByTestId("timeline-entry");
  await page.getByRole("radiogroup", { name: "Stage" }).getByRole("radio", { name: "Qualified" }).click();
  await expect(entries.first()).toContainText("Moved from New to Qualified");
  await logActivity(page, "Call", "Agreed the next step");
  await expect(entries.filter({ hasText: "Agreed the next step" })).toBeVisible();
  await expect(entries.first()).toContainText("Agreed the next step");
});
