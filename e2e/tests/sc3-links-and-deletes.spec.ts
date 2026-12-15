import { expect, getJson, resetData, row, rowAction, test } from "../fixtures";

test.beforeAll(() => resetData());

interface Contact {
  id: number;
  name: string;
  status: string;
  organization_id: number | null;
}
interface Deal {
  id: number;
  name: string;
  contact_id: number | null;
  organization_id: number;
}

test("SC3: contacts filter by status with the right counts", async ({ page, request }) => {
  const contacts = await getJson<Contact[]>(request, "/contacts");
  await page.goto("/contacts");
  const filter = page.getByRole("radiogroup", { name: "Filter by status" });
  await expect(filter.getByRole("radio", { name: `All ${contacts.length}` })).toBeVisible();
  for (const [status, label] of [
    ["lead", "Lead"],
    ["qualified", "Qualified"],
    ["customer", "Customer"],
  ]) {
    const count = contacts.filter((c) => c.status === status).length;
    await filter.getByRole("radio", { name: `${label} ${count}` }).click();
    await expect(page.locator("tbody tr")).toHaveCount(count);
    for (const text of await page.locator("tbody tr td:last-child").evaluateAll((cells) => cells.map((c) => c.previousElementSibling?.textContent))) {
      expect(text).toBe(label);
    }
  }
});

test("SC3: record pages show what they're linked to", async ({ page, request }) => {
  const deals = await getJson<Deal[]>(request, "/deals");
  const deal = deals.find((d) => d.contact_id)!;
  const contacts = await getJson<Contact[]>(request, "/contacts");
  const contact = contacts.find((c) => c.id === deal.contact_id)!;

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(contact.name);
  const dealsPanel = page.getByRole("region", { name: "Deals" });
  await expect(dealsPanel.getByRole("link", { name: deal.name })).toBeVisible();
  await page.locator(`a[href="/organizations/${contact.organization_id}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/organizations/${contact.organization_id}$`));
  await expect(page.getByRole("region", { name: "Contacts" }).getByRole("link", { name: contact.name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("link", { name: deal.name })).toBeVisible();

  await page.getByRole("region", { name: "Deals" }).getByRole("link", { name: deal.name }).click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(deal.name);
  // In the header: timeline entries can link to the same contact.
  await expect(page.locator("main header").getByRole("link", { name: contact.name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Timeline" }).getByTestId("timeline-entry").first()).toBeVisible();
});

test("SC3: deleting an organization takes its contacts, deals and activities", async ({ page, request }) => {
  const orgs = await getJson<{ id: number; name: string }[]>(request, "/organizations");
  const org = orgs.find((o) => o.name === "Tidewater Freight")!;
  const impact = await getJson<{ contacts: number; deals: number; activities: number }>(request, `/organizations/${org.id}/delete-impact`);
  expect(impact.contacts + impact.deals).toBeGreaterThan(0);

  await page.goto("/organizations");
  await rowAction(page, org.name, "Delete");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(`${impact.contacts} contact`);
  await expect(dialog).toContainText(`${impact.deals} deal`);
  await expect(dialog).toContainText(`${impact.activities} activities`);
  await dialog.getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByText("Organization deleted")).toBeVisible();
  await expect(row(page, org.name)).toHaveCount(0);

  const contacts = await getJson<Contact[]>(request, "/contacts");
  const deals = await getJson<Deal[]>(request, "/deals");
  expect(contacts.filter((c) => c.organization_id === org.id)).toHaveLength(0);
  expect(deals.filter((d) => d.organization_id === org.id)).toHaveLength(0);
  const activities = await getJson<{ contact_name: string | null }[]>(request, "/activities");
  expect(activities.length).toBeGreaterThan(0);
});

test("SC3: a main contact can't be deleted, and the dialog names the deals", async ({ page, request }) => {
  const deals = await getJson<Deal[]>(request, "/deals");
  const contacts = await getJson<Contact[]>(request, "/contacts");
  const blocked = contacts.find((c) => deals.some((d) => d.contact_id === c.id))!;
  const theirDeals = deals.filter((d) => d.contact_id === blocked.id);

  await page.goto("/contacts");
  await page.getByRole("searchbox").fill(blocked.name);
  await rowAction(page, blocked.name, "Delete");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(`${blocked.name} can't be deleted yet`);
  for (const d of theirDeals) await expect(dialog.getByRole("link", { name: d.name })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Delete contact" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(dialog).toBeHidden();
  await expect(row(page, blocked.name)).toBeVisible();
});

test("SC3: a deal link from a blocked organization change closes the form", async ({ page, request, consoleErrors }) => {
  const deal = (await getJson<Deal[]>(request, "/deals")).find((d) => d.contact_id)!;
  await page.goto(`/contacts/${deal.contact_id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Edit contact" });
  await dialog.getByRole("combobox", { name: "Organization" }).click();
  await page.getByRole("option", { name: "No organization" }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await dialog.getByRole("alert").getByRole("link").first().click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(dialog).toBeHidden();
  // The refused save is the point of this test; the browser logs its 409 by itself.
  expect(consoleErrors.splice(0)).toEqual([expect.stringContaining("409")]);
});

test("SC3: a link that can't be a record says it doesn't exist", async ({ page }) => {
  for (const [path, what] of [
    ["/deals/abc", "deal"],
    ["/contacts/0", "contact"],
    ["/organizations/1.5", "organization"],
  ]) {
    await page.goto(path);
    await expect(page.getByText(`That ${what} doesn't exist. It may have been deleted.`)).toBeVisible();
  }
});
