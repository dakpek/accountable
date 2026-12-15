import { test as base, expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { apiPort, root, testDb } from "./playwright.config";

export const api = `http://127.0.0.1:${apiPort}/api`;

/** Every test fails on any console error or page error. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await use(errors);
      expect(errors, "console errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Reset the test database to the sample data, as `npm run seed` does. */
export function resetData(): string {
  return execFileSync("uv", ["run", "--directory", "backend", "python", "-m", "accountable.seed"], {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DB: testDb },
    encoding: "utf8",
  });
}

/** Start a second, fresh backend on the same database, as after a restart, and read from it. */
export async function readAfterRestart<T>(path: string): Promise<T> {
  const port = apiPort + 1;
  const child = spawn("uv", ["run", "uvicorn", "accountable.main:app", "--app-dir", "backend", "--host", "127.0.0.1", "--port", String(port)], {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DB: testDb },
    stdio: "ignore",
  });
  try {
    for (let i = 0; i < 100; i++) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/api${path}`);
        if (response.ok) return (await response.json()) as T;
      } catch {
        // not up yet
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error("The restarted backend didn't answer");
  } finally {
    child.kill();
  }
}

export async function getJson<T>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(`${api}${path}`);
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as T;
}

export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Pick an option in one of the app's searchable pickers. */
export async function pick(page: Page, label: RegExp | string, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByPlaceholder(/^Search/).last().fill(option);
  await page.getByRole("option", { name: new RegExp(`^${option.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) }).first().click();
}

/** The first cell of each body row in the page's table. */
export async function firstColumn(page: Page): Promise<string[]> {
  return page.locator("tbody tr td:first-child").allInnerTexts();
}

export function row(page: Page, text: string): Locator {
  return page.locator("tbody tr", { hasText: text });
}

export async function rowAction(page: Page, name: string, action: "Edit" | "Delete") {
  await page.getByRole("button", { name: `Actions for ${name}`, exact: true }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

/** Drag with real mouse steps, as a person would, so dnd-kit sees the movement. */
export async function drag(page: Page, from: Locator, to: Locator, position: "top" | "middle" | "bottom" = "top") {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  const y = position === "top" ? b.y + 8 : position === "middle" ? b.y + b.height / 2 : b.y + b.height - 8;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 4, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, y, { steps: 20 });
  await page.waitForTimeout(150);
  await page.mouse.move(b.x + b.width / 2, y + 1, { steps: 2 });
  await page.mouse.up();
}

export async function columnNames(page: Page, stage: string): Promise<string[]> {
  const labels = await page.locator(`[data-stage=${stage}] [data-testid=deal-card]`).evaluateAll((cards) =>
    cards.map((c) => c.getAttribute("aria-label") ?? ""),
  );
  return labels.map((l) => l.split(",")[0]);
}
