import type { Page } from "@playwright/test";
import { expect, firstColumn, getJson, pick, readAfterRestart, resetData, row, rowAction, test } from "../fixtures";

test.beforeAll(() => resetData());

async function search(page: Page, text: string) {
  const box = page.getByRole("searchbox");
  await box.fill(text);
}

async function checkSortsBothWays(page: Page, column: string) {
  const header = page.getByRole("columnheader", { name: new RegExp(`^${column}`) });
  await header.getByRole("button").click();
  const first = await firstColumn(page);
  const firstSort = await header.getAttribute("aria-sort");
  await header.getByRole("button").click();
  const second = await firstColumn(page);
  expect(await header.getAttribute("aria-sort")).not.toBe(firstSort);
  expect(second).not.toEqual(first);
  expect([...second].reverse().join("|") === first.join("|") || second[0] !== first[0]).toBeTruthy();
}

test("SC2: organizations can be added, found, sorted, edited and deleted", async ({ page, request }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization +" }).first().click();
  await page.getByLabel(/^Name/).fill("Zephyr Robotics");
  await page.getByLabel("Industry").fill("Robotics");
  await page.getByLabel("Website").fill("httpzephyr.example.com");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();

  // Starts with "http" but isn't a full address, so the link needs "https://" added.
  await expect(page.getByRole("link", { name: "httpzephyr.example.com" })).toHaveAttribute("href", "https://httpzephyr.example.com");

  await search(page, "zephyr");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await search(page, "ROBOTICS");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await search(page, "");
  await checkSortsBothWays(page, "Name");
  await checkSortsBothWays(page, "Open value");

  await rowAction(page, "Zephyr Robotics", "Edit");
  await page.getByLabel(/^Name/).fill("Zephyr Robotics Ltd");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();

  await page.reload();
  await expect(row(page, "Zephyr Robotics Ltd")).toBeVisible();
  const afterRestart = await readAfterRestart<{ name: string }[]>("/organizations");
  expect(afterRestart.map((o) => o.name)).toContain("Zephyr Robotics Ltd");

  await rowAction(page, "Zephyr Robotics Ltd", "Delete");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Delete Zephyr Robotics Ltd?");
  await expect(dialog).toContainText("Nothing else is linked to it.");
  await dialog.getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByText("Organization deleted")).toBeVisible();
  await page.reload();
  await expect(row(page, "Zephyr Robotics Ltd")).toHaveCount(0);
  const orgs = await getJson<{ name: string }[]>(request, "/organizations");
  expect(orgs.map((o) => o.name)).not.toContain("Zephyr Robotics Ltd");
});

test("SC2: contacts at each status can be added, found, sorted, edited and deleted", async ({ page }) => {
  await page.goto("/contacts");
  const people = [
    { name: "Avery Quill", status: "Lead" },
    { name: "Blake Quill", status: "Qualified" },
    { name: "Casey Quill", status: "Customer" },
  ];
  for (const person of people) {
    await page.getByRole("button", { name: "New contact +" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^Name/).fill(person.name);
    await dialog.getByLabel("Job title").fill("Buyer");
    await dialog.getByLabel("Email").fill(`${person.name.split(" ")[0].toLowerCase()}@quill.example.com`);
    if (person.name === "Avery Quill") await pick(page, /^Organization/, "Kestrel Capital");
    await dialog.getByRole("radio", { name: person.status }).click();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
  }

  await search(page, "quill");
  await expect(page.locator("tbody tr")).toHaveCount(3);
  for (const person of people) await expect(row(page, person.name)).toContainText(person.status);
  await expect(row(page, "Avery Quill")).toContainText("Kestrel Capital");
  await search(page, "kestrel capital");
  await expect(row(page, "Avery Quill")).toBeVisible();
  await search(page, "quill");
  await checkSortsBothWays(page, "Name");
  await checkSortsBothWays(page, "Status");

  await rowAction(page, "Blake Quill", "Edit");
  await page.getByRole("dialog").getByLabel("Phone").fill("+1 555 222 3333");
  await page.getByRole("dialog").getByRole("radio", { name: "Customer" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Contact saved").last()).toBeVisible();

  await page.reload();
  await search(page, "blake");
  await expect(row(page, "Blake Quill")).toContainText("Customer");
  await expect(row(page, "Blake Quill")).toContainText("+1 555 222 3333");
  const afterRestart = await readAfterRestart<{ name: string; status: string }[]>("/contacts");
  expect(afterRestart.find((c) => c.name === "Blake Quill")?.status).toBe("customer");

  await rowAction(page, "Blake Quill", "Delete");
  await page.getByRole("dialog").getByRole("button", { name: "Delete contact" }).click();
  await expect(page.getByText("Contact deleted")).toBeVisible();
  await page.reload();
  await search(page, "quill");
  await expect(page.locator("tbody tr")).toHaveCount(2);
});

test("SC2: deals can be added, found, sorted, edited and deleted", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal +" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Name/).fill("Orbital sensors");
  await pick(page, /^Organization/, "Ferrous Works");
  await dialog.getByLabel(/^Value/).fill("88000");
  await dialog.getByLabel(/^Stage/).selectOption("proposal");
  await expect(dialog.getByLabel("Probability of close")).toHaveValue("40");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();

  await search(page, "orbital");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(row(page, "Orbital sensors")).toContainText("$88,000 USD");
  await expect(row(page, "Orbital sensors")).toContainText("Proposal");
  await expect(row(page, "Orbital sensors")).toContainText("$35,200 USD");
  await search(page, "ferrous");
  await expect(row(page, "Orbital sensors")).toBeVisible();
  await search(page, "");
  await checkSortsBothWays(page, "Value");
  await checkSortsBothWays(page, "Name");

  await rowAction(page, "Orbital sensors", "Edit");
  await page.getByRole("dialog").getByLabel(/^Value/).fill("91500");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  await page.reload();
  await expect(row(page, "Orbital sensors")).toContainText("$91,500 USD");
  const afterRestart = await readAfterRestart<{ name: string; value: number }[]>("/deals");
  expect(afterRestart.find((d) => d.name === "Orbital sensors")?.value).toBe(91500);

  await rowAction(page, "Orbital sensors", "Delete");
  await expect(page.getByRole("dialog")).toContainText("Delete Orbital sensors?");
  await page.getByRole("dialog").getByRole("button", { name: "Delete deal" }).click();
  await expect(page.getByText("Deal deleted")).toBeVisible();
  await page.reload();
  await expect(row(page, "Orbital sensors")).toHaveCount(0);
});

test("SC2: forms explain what's wrong in plain words", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal +" }).first().click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter a name")).toBeVisible();
  await expect(page.getByText("Enter a value in whole dollars, 0 or more")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("SC2: the reset command brings back the sample data", async ({ page, request }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization +" }).first().click();
  await page.getByLabel(/^Name/).fill("Temporary Co");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();

  const output = resetData();
  expect(output).toMatch(/Backed up the current database to .*backups/);

  await page.reload();
  await expect(page.locator("tbody tr")).toHaveCount(15);
  await expect(row(page, "Temporary Co")).toHaveCount(0);
  const contacts = await getJson<unknown[]>(request, "/contacts");
  expect(contacts).toHaveLength(40);
});

test("SC2: changes are saved when the computer has no internet connection", async ({ page, request }) => {
  // The browser fires this event when Wi-Fi drops. The server is local, so nothing should wait for it.
  const goOffline = () => page.evaluate(() => window.dispatchEvent(new Event("offline")));

  await page.goto("/organizations");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await goOffline();
  await page.getByRole("button", { name: "New organization +" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Name/).fill("Offline Harbor");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, "Offline Harbor")).toBeVisible();
  // A page that hasn't been loaded yet opens too.
  await row(page, "Offline Harbor").click();
  await expect(page.getByRole("heading", { level: 1, name: "Offline Harbor" })).toBeVisible();

  const deal = (await getJson<{ id: number; stage: string }[]>(request, "/deals")).find((d) => d.stage === "new")!;
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("radiogroup", { name: "Stage" })).toBeVisible();
  await goOffline();
  await page.getByRole("radiogroup", { name: "Stage" }).getByRole("radio", { name: "Qualified" }).click();
  await expect(page.getByText("Moved from New to Qualified")).toBeVisible();
});
